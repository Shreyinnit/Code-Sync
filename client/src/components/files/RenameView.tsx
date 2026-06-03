import { useFileSystem } from "@/context/FileContext"
import { FormEvent, useCallback, useEffect, useRef, useState } from "react"
import toast from "react-hot-toast"

interface RenameViewProps {
    id: string
    preName: string
    type: "file" | "directory"
    setEditing: (isEditing: boolean) => void
}

function RenameView({ id, preName, setEditing, type }: RenameViewProps) {
    const [name, setName] = useState<string>(preName || "")
    const { renameFile, openFile, renameDirectory } = useFileSystem()
    const formRef = useRef<HTMLFormElement>(null)
    // Guard so the outside-click listener is only active after mount + a tick.
    // This prevents the original click that opened this rename view from also
    // closing it instantly.
    const readyRef = useRef(false)

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        e.stopPropagation()

        const capitalizedType = type.charAt(0).toUpperCase() + type.slice(1)

        if (name === "") {
            toast.error(`${capitalizedType} name cannot be empty`)
            return
        }
        if (name.length > 25) {
            toast.error(
                `${capitalizedType} name cannot be longer than 25 characters`,
            )
            return
        }
        if (name === preName) {
            setEditing(false)
            return
        }

        const isRenamed =
            type === "directory"
                ? renameDirectory(id, name)
                : renameFile(id, name)

        if (isRenamed) {
            if (type === "file") openFile(id)
            setEditing(false)
        } else {
            toast.error(`${capitalizedType} with that name already exists`)
        }
    }

    const handleFormKeyDown = useCallback(
        (e: KeyboardEvent) => {
            if (e.key === "Enter") {
                formRef.current?.requestSubmit()
            } else if (e.key === "Escape") {
                setEditing(false)
            }
        },
        [setEditing],
    )

    const handleOutsideClick = useCallback(
        (e: MouseEvent) => {
            if (!readyRef.current) return
            const formNode = formRef.current
            if (formNode && !formNode.contains(e.target as Node)) {
                setEditing(false)
            }
        },
        [setEditing],
    )

    useEffect(() => {
        const formNode = formRef.current
        if (!formNode) return

        // Focus and select the input directly
        const input = formNode.querySelector("input")
        if (input) {
            input.focus()
            input.select()
        }

        // Activate outside-click guard only after the next frame so the
        // creation click that mounted us doesn't immediately close us.
        const readyTimer = setTimeout(() => {
            readyRef.current = true
        }, 100)

        formNode.addEventListener("keydown", handleFormKeyDown)
        document.addEventListener("mousedown", handleOutsideClick)

        return () => {
            clearTimeout(readyTimer)
            readyRef.current = false
            formNode.removeEventListener("keydown", handleFormKeyDown)
            document.removeEventListener("mousedown", handleOutsideClick)
        }
    }, [handleFormKeyDown, handleOutsideClick])

    return (
        <div className="rounded-md">
            <form
                onSubmit={handleSubmit}
                ref={formRef}
                className="flex w-full items-center gap-2 rounded-md"
                onClick={(e) => e.stopPropagation()}
            >
                <input
                    type="text"
                    className="w-full flex-grow rounded-sm bg-dark px-2 text-base text-white outline-none"
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                />
            </form>
        </div>
    )
}

export default RenameView
