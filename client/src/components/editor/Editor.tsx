import { useAppContext } from "@/context/AppContext"
import { useFileSystem } from "@/context/FileContext"
import { useSettings } from "@/context/SettingContext"
import { useSocket } from "@/context/SocketContext"
import usePageEvents from "@/hooks/usePageEvents"
import useResponsive from "@/hooks/useResponsive"
import { editorThemes } from "@/resources/Themes"
import { FileSystemItem } from "@/types/file"
import { SocketEvent } from "@/types/socket"
import { getUserColor } from "@/utils/file"
import { color } from "@uiw/codemirror-extensions-color"
import { hyperLink } from "@uiw/codemirror-extensions-hyper-link"
import { LanguageName, loadLanguage } from "@uiw/codemirror-extensions-langs"
import CodeMirror, {
    EditorView,
    Extension,
    ViewUpdate,
    scrollPastEnd,
} from "@uiw/react-codemirror"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import toast from "react-hot-toast"
import { cursorTooltipBaseTheme, tooltipField } from "./tooltip"
import { UserEdit, setUserEditsEffect, userEditsField } from "./userHighlight"

function Editor() {
    const { users, currentUser } = useAppContext()
    const { activeFile, setActiveFile } = useFileSystem()
    const { theme, language, fontSize } = useSettings()
    const { socket } = useSocket()
    const { viewHeight } = useResponsive()

    const [timeOutId, setTimeOutId] = useState<NodeJS.Timeout | null>(null)

    // Ref to the underlying CodeMirror EditorView so we can dispatch effects
    const editorViewRef = useRef<EditorView | null>(null)

    // Per-user edit ranges: Map<username, UserEdit>
    const userEditsRef = useRef<Map<string, UserEdit>>(new Map())
    // Per-user fade timers
    const fadeTimersRef = useRef<Map<string, NodeJS.Timeout>>(new Map())

    // Keep a stable ref to activeFile.id so socket handlers don't go stale
    const activeFileIdRef = useRef<string | undefined>(activeFile?.id)
    useEffect(() => {
        activeFileIdRef.current = activeFile?.id
    }, [activeFile?.id])

    const filteredUsers = useMemo(
        () =>
            users.filter(
                (u) =>
                    u.username !== currentUser.username &&
                    u.currentFile === activeFile?.id,
            ),
        [users, currentUser, activeFile?.id],
    )

    const [extensions, setExtensions] = useState<Extension[]>([])

    // Rebuild and dispatch all current user-edit highlights to the editor
    const flushHighlights = useCallback(() => {
        if (!editorViewRef.current) return
        const all: UserEdit[] = []
        userEditsRef.current.forEach((edit) => all.push(edit))
        editorViewRef.current.dispatch({
            effects: setUserEditsEffect.of(all),
        })
    }, [])

    // Listen for FILE_UPDATED events from remote users to apply highlights
    useEffect(() => {
        const handleRemoteEdit = ({
            fileId,
            username,
            editRanges,
        }: {
            fileId: string
            username?: string
            editRanges?: { from: number; to: number }[]
        }) => {
            if (
                !username ||
                !editRanges?.length ||
                fileId !== activeFileIdRef.current
            )
                return

            const color = getUserColor(username)

            // Merge all ranges for this user into a single spanning edit
            const from = Math.min(...editRanges.map((r) => r.from))
            const to = Math.max(...editRanges.map((r) => r.to))
            userEditsRef.current.set(username, { username, color, from, to })

            // Reset fade timer for this user
            const existing = fadeTimersRef.current.get(username)
            if (existing) clearTimeout(existing)
            const timer = setTimeout(() => {
                userEditsRef.current.delete(username)
                fadeTimersRef.current.delete(username)
                flushHighlights()
            }, 5000)
            fadeTimersRef.current.set(username, timer)

            flushHighlights()
        }

        socket.on(SocketEvent.FILE_UPDATED, handleRemoteEdit)
        return () => {
            socket.off(SocketEvent.FILE_UPDATED, handleRemoteEdit)
        }
    }, [socket, flushHighlights])

    // Clear all highlights when the active file changes
    useEffect(() => {
        userEditsRef.current.clear()
        fadeTimersRef.current.forEach((t) => clearTimeout(t))
        fadeTimersRef.current.clear()
        if (editorViewRef.current) {
            editorViewRef.current.dispatch({
                effects: setUserEditsEffect.of([]),
            })
        }
    }, [activeFile?.id])

    const onCodeChange = (code: string, view: ViewUpdate) => {
        if (!activeFile) return

        const updatedFile: FileSystemItem = { ...activeFile, content: code }
        setActiveFile(updatedFile)

        // Collect changed ranges in the new document for remote highlighting
        const editRanges: { from: number; to: number }[] = []
        view.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
            if (fromB < toB) editRanges.push({ from: fromB, to: toB })
        })

        const cursorPosition = view.state.selection.main.head
        socket.emit(SocketEvent.TYPING_START, {
            cursorPosition,
            fileId: activeFile.id,
        })
        socket.emit(SocketEvent.FILE_UPDATED, {
            fileId: activeFile.id,
            newContent: code,
            editRanges,
        })

        if (timeOutId) clearTimeout(timeOutId)
        setTimeOutId(
            setTimeout(() => socket.emit(SocketEvent.TYPING_PAUSE), 1000),
        )
    }

    useEffect(() => {
        return () => {
            if (timeOutId) clearTimeout(timeOutId)
        }
    }, [timeOutId])

    usePageEvents()

    useEffect(() => {
        const extensionsList: Extension[] = [
            color,
            hyperLink,
            tooltipField(filteredUsers),
            cursorTooltipBaseTheme,
            userEditsField,
            scrollPastEnd(),
        ]

        const langExt = loadLanguage(language.toLowerCase() as LanguageName)
        if (langExt) {
            extensionsList.push(langExt)
        } else {
            toast.error(
                `Syntax highlighting is unavailable for "${language}". Try selecting a different language in settings.`,
                { duration: 5000 },
            )
        }

        setExtensions(extensionsList)
    }, [filteredUsers, language])

    return (
        <div className="relative w-full h-full border border-gray-700 rounded-lg overflow-hidden bg-gray-900">
            <CodeMirror
                theme={editorThemes[theme]}
                onChange={onCodeChange}
                value={activeFile?.content || ""}
                extensions={extensions}
                minHeight="100%"
                maxWidth="100vw"
                style={{
                    fontSize: `${fontSize}px`,
                    height: viewHeight,
                    padding: "10px",
                }}
                onCreateEditor={(view) => {
                    editorViewRef.current = view
                }}
            />
        </div>
    )
}

export default Editor
