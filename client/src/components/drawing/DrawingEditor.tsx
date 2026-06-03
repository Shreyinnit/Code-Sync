import { useAppContext } from "@/context/AppContext"
import { useSocket } from "@/context/SocketContext"
import useWindowDimensions from "@/hooks/useWindowDimensions"
import { SocketEvent } from "@/types/socket"
import { useCallback, useEffect, useRef } from "react"
import { HistoryEntry, RecordsDiff, TLRecord, Tldraw, useEditor } from "tldraw"

function DrawingEditor() {
    const { isMobile } = useWindowDimensions()

    return (
        <Tldraw
            inferDarkMode
            forceMobile={isMobile}
            defaultName="Editor"
            className="z-0"
        >
            <ReachEditor />
        </Tldraw>
    )
}

function ReachEditor() {
    const editor = useEditor()
    const { drawingData, setDrawingData } = useAppContext()
    const { socket } = useSocket()

    // Track whether we've applied the initial snapshot so we only do it once.
    const hasLoadedRef = useRef(false)

    // Keep a stable ref to drawingData so event handlers don't go stale.
    const drawingDataRef = useRef(drawingData)
    useEffect(() => {
        drawingDataRef.current = drawingData
    }, [drawingData])

    // Apply the synced snapshot the first time valid drawingData is available.
    // Using a ref guard means we respond to late-arriving SYNC_DRAWING data
    // without re-loading on every subsequent stroke.
    useEffect(() => {
        if (
            !hasLoadedRef.current &&
            drawingData &&
            Object.keys(drawingData).length > 0
        ) {
            editor.store.loadSnapshot(drawingData)
            hasLoadedRef.current = true
        }
    }, [drawingData, editor.store])

    const handleChangeEvent = useCallback(
        (change: HistoryEntry<TLRecord>) => {
            const snapshot = change.changes
            setDrawingData(editor.store.getSnapshot())
            socket.emit(SocketEvent.DRAWING_UPDATE, { snapshot })
        },
        [editor.store, setDrawingData, socket],
    )

    const handleRemoteDrawing = useCallback(
        ({ snapshot }: { snapshot: RecordsDiff<TLRecord> }) => {
            editor.store.mergeRemoteChanges(() => {
                const { added, updated, removed } = snapshot

                for (const record of Object.values(added)) {
                    editor.store.put([record])
                }
                for (const [, to] of Object.values(updated)) {
                    editor.store.put([to])
                }
                for (const record of Object.values(removed)) {
                    editor.store.remove([record.id])
                }
            })

            setDrawingData(editor.store.getSnapshot())
        },
        [editor.store, setDrawingData],
    )

    useEffect(() => {
        const cleanupFunction = editor.store.listen(handleChangeEvent, {
            source: "user",
            scope: "document",
        })
        socket.on(SocketEvent.DRAWING_UPDATE, handleRemoteDrawing)

        return () => {
            cleanupFunction()
            socket.off(SocketEvent.DRAWING_UPDATE, handleRemoteDrawing)
        }
        // drawingData intentionally excluded: it changes on every stroke and
        // would cause constant re-subscription. The handlers use editor.store
        // directly and don't need the React drawingData state.
    }, [editor.store, handleChangeEvent, handleRemoteDrawing, socket])

    return null
}

export default DrawingEditor
