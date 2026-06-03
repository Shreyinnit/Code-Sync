import { useAppContext } from "@/context/AppContext"
import { useFileSystem } from "@/context/FileContext"
import { useViews } from "@/context/ViewContext"
import { useContextMenu } from "@/hooks/useContextMenu"
import useWindowDimensions from "@/hooks/useWindowDimensions"
import useResponsive from "@/hooks/useResponsive"
import { ACTIVITY_STATE } from "@/types/app"
import { FileSystemItem } from "@/types/file"
import { sortFileSystemItem } from "@/utils/file"
import { getIconClassName } from "@/utils/getIconClassName"
import { Icon } from "@iconify/react"
import cn from "classnames"
import { MouseEvent, useEffect, useRef, useState } from "react"
import { AiOutlineFolder, AiOutlineFolderOpen } from "react-icons/ai"
import { MdDelete } from "react-icons/md"
import { PiPencilSimpleFill } from "react-icons/pi"
import {
    RiFileAddLine,
    RiFolderAddLine,
    RiFolderUploadLine,
} from "react-icons/ri"
import RenameView from "./RenameView"
import { toast } from "react-hot-toast"

function FileStructureView() {
    const {
        fileStructure,
        createFile,
        createDirectory,
        collapseDirectories,
    } = useFileSystem()
    // ID of a newly created item that should auto-enter rename mode
    const [editingId, setEditingId] = useState<string | null>(null)
    const { minHeightReached } = useResponsive()

    const clearEditingId = () => setEditingId(null)

    // Create directly with a default name and put it in rename mode.
    // setTimeout(0) defers the rename mode until React has rendered the new
    // node — otherwise the RenameView's outside-click listener can catch the
    // creation click and immediately cancel itself.
    const createWithRename = (
        type: "file" | "directory",
        parentDirId: string,
    ) => {
        try {
            const defaultName = type === "file" ? "untitled" : "new-folder"
            const newId =
                type === "file"
                    ? createFile(parentDirId, defaultName)
                    : createDirectory(parentDirId, defaultName)
            setTimeout(() => setEditingId(newId), 50)
        } catch {
            toast.error(`Failed to create ${type}`)
        }
    }

    const handleRootNewFile = () => createWithRename("file", fileStructure.id)
    const handleRootNewFolder = () =>
        createWithRename("directory", fileStructure.id)

    const sortedFileStructure = sortFileSystemItem(fileStructure)

    return (
        <div className="flex flex-grow flex-col">
            {/* Header row with all action icons */}
            <div className="flex items-center justify-between border-b border-darkHover pb-2 mb-1">
                <span className="text-lg font-medium">Files</span>
                <div className="flex gap-1">
                    <button
                        type="button"
                        className="rounded-md p-1 hover:bg-darkHover"
                        onClick={handleRootNewFile}
                        title="New File"
                    >
                        <RiFileAddLine size={18} />
                    </button>
                    <button
                        type="button"
                        className="rounded-md p-1 hover:bg-darkHover"
                        onClick={handleRootNewFolder}
                        title="New Folder"
                    >
                        <RiFolderAddLine size={18} />
                    </button>
                    <button
                        type="button"
                        className="rounded-md p-1 hover:bg-darkHover"
                        onClick={collapseDirectories}
                        title="Collapse All"
                    >
                        <RiFolderUploadLine size={18} />
                    </button>
                </div>
            </div>

            <div
                className={cn(
                    "min-h-[200px] flex-grow overflow-auto pr-2 sm:min-h-0",
                    {
                        "h-[calc(80vh-170px)]": !minHeightReached,
                        "h-[85vh]": minHeightReached,
                    },
                )}
            >
                {sortedFileStructure.children &&
                    sortedFileStructure.children.map((item) => (
                        <Directory
                            key={item.id}
                            item={item}
                            createWithRename={createWithRename}
                            editingId={editingId}
                            clearEditingId={clearEditingId}
                        />
                    ))}
            </div>
        </div>
    )
}

function Directory({
    item,
    createWithRename,
    editingId,
    clearEditingId,
}: {
    item: FileSystemItem
    createWithRename: (type: "file" | "directory", parentDirId: string) => void
    editingId: string | null
    clearEditingId: () => void
}) {
    const [isEditing, setEditing] = useState<boolean>(editingId === item.id)
    const dirRef = useRef<HTMLDivElement | null>(null)
    const { coords, menuOpen, setMenuOpen } = useContextMenu({ ref: dirRef })
    const { deleteDirectory, toggleDirectory } = useFileSystem()

    // Enter rename mode when this directory was just created
    useEffect(() => {
        if (editingId === item.id) setEditing(true)
    }, [editingId, item.id])

    const handleSetEditing = (val: boolean) => {
        setEditing(val)
        if (!val) clearEditingId()
    }

    const handleDirClick = (e: MouseEvent) => {
        e.stopPropagation()
        toggleDirectory(item.id)
    }

    const handleRenameDirectory = (e: MouseEvent) => {
        e.stopPropagation()
        setMenuOpen(false)
        setEditing(true)
    }

    const handleDeleteDirectory = (e: MouseEvent) => {
        e.stopPropagation()
        setMenuOpen(false)
        if (confirm("Are you sure you want to delete this directory?")) {
            deleteDirectory(item.id)
        }
    }

    useEffect(() => {
        const dirNode = dirRef.current
        if (!dirNode) return
        dirNode.tabIndex = 0
        const handleF2 = (e: globalThis.KeyboardEvent) => {
            e.stopPropagation()
            if (e.key === "F2") setEditing(true)
        }
        dirNode.addEventListener("keydown", handleF2)
        return () => dirNode.removeEventListener("keydown", handleF2)
    }, [])

    if (item.type === "file") {
        return (
            <File
                item={item}
                editingId={editingId}
                clearEditingId={clearEditingId}
            />
        )
    }

    return (
        <div className="overflow-x-auto">
            <div
                className="flex w-full items-center rounded-md px-2 py-1 hover:bg-darkHover"
                onClick={handleDirClick}
                ref={dirRef}
            >
                {item.isOpen ? (
                    <AiOutlineFolderOpen size={24} className="mr-2 min-w-fit" />
                ) : (
                    <AiOutlineFolder size={24} className="mr-2 min-w-fit" />
                )}
                {isEditing ? (
                    <RenameView
                        id={item.id}
                        preName={item.name}
                        type="directory"
                        setEditing={handleSetEditing}
                    />
                ) : (
                    <p
                        className="flex-grow cursor-pointer overflow-hidden truncate"
                        title={item.name}
                    >
                        {item.name}
                    </p>
                )}
            </div>
            <div
                className={cn(
                    { hidden: !item.isOpen },
                    { block: item.isOpen },
                    { "pl-4": item.name !== "root" },
                )}
            >
                {item.children &&
                    item.children.map((child) => (
                        <Directory
                            key={child.id}
                            item={child}
                            createWithRename={createWithRename}
                            editingId={editingId}
                            clearEditingId={clearEditingId}
                        />
                    ))}
            </div>

            {menuOpen && (
                <DirectoryMenu
                    handleDeleteDirectory={handleDeleteDirectory}
                    handleRenameDirectory={handleRenameDirectory}
                    handleNewFile={(e) => {
                        e.stopPropagation()
                        setMenuOpen(false)
                        createWithRename("file", item.id)
                    }}
                    handleNewFolder={(e) => {
                        e.stopPropagation()
                        setMenuOpen(false)
                        createWithRename("directory", item.id)
                    }}
                    left={coords.x}
                    top={coords.y}
                />
            )}
        </div>
    )
}

const File = ({
    item,
    editingId,
    clearEditingId,
}: {
    item: FileSystemItem
    editingId: string | null
    clearEditingId: () => void
}) => {
    const { deleteFile, openFile } = useFileSystem()
    const [isEditing, setEditing] = useState<boolean>(editingId === item.id)
    const { setIsSidebarOpen } = useViews()
    const { isMobile } = useWindowDimensions()
    const { activityState, setActivityState } = useAppContext()
    const fileRef = useRef<HTMLDivElement | null>(null)
    const { menuOpen, coords, setMenuOpen } = useContextMenu({ ref: fileRef })

    useEffect(() => {
        if (editingId === item.id) setEditing(true)
    }, [editingId, item.id])

    const handleSetEditing = (val: boolean) => {
        setEditing(val)
        if (!val) clearEditingId()
    }

    const handleFileClick = (e: MouseEvent) => {
        e.stopPropagation()
        if (isEditing) return
        openFile(item.id)
        if (isMobile) setIsSidebarOpen(false)
        if (activityState === ACTIVITY_STATE.DRAWING)
            setActivityState(ACTIVITY_STATE.CODING)
    }

    const handleRenameFile = (e: MouseEvent) => {
        e.stopPropagation()
        setEditing(true)
        setMenuOpen(false)
    }

    const handleDeleteFile = (e: MouseEvent) => {
        e.stopPropagation()
        setMenuOpen(false)
        if (confirm("Are you sure you want to delete this file?"))
            deleteFile(item.id)
    }

    useEffect(() => {
        const fileNode = fileRef.current
        if (!fileNode) return
        fileNode.tabIndex = 0
        const handleF2 = (e: globalThis.KeyboardEvent) => {
            e.stopPropagation()
            if (e.key === "F2") setEditing(true)
        }
        fileNode.addEventListener("keydown", handleF2)
        return () => fileNode.removeEventListener("keydown", handleF2)
    }, [])

    return (
        <div
            className="flex w-full items-center rounded-md px-2 py-1 hover:bg-darkHover"
            onClick={handleFileClick}
            ref={fileRef}
        >
            <Icon
                icon={getIconClassName(item.name)}
                fontSize={22}
                className="mr-2 min-w-fit"
            />
            {isEditing ? (
                <RenameView
                    id={item.id}
                    preName={item.name}
                    type="file"
                    setEditing={handleSetEditing}
                />
            ) : (
                <p
                    className="flex-grow cursor-pointer overflow-hidden truncate"
                    title={item.name}
                >
                    {item.name}
                </p>
            )}
            {menuOpen && (
                <FileMenu
                    top={coords.y}
                    left={coords.x}
                    handleRenameFile={handleRenameFile}
                    handleDeleteFile={handleDeleteFile}
                />
            )}
        </div>
    )
}

const FileMenu = ({
    top,
    left,
    handleRenameFile,
    handleDeleteFile,
}: {
    top: number
    left: number
    handleRenameFile: (e: MouseEvent) => void
    handleDeleteFile: (e: MouseEvent) => void
}) => (
    <div
        className="absolute z-10 w-[150px] rounded-md border border-darkHover bg-dark p-1"
        style={{ top, left }}
    >
        <button
            type="button"
            onClick={handleRenameFile}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 hover:bg-darkHover"
        >
            <PiPencilSimpleFill size={18} />
            Rename
        </button>
        <button
            type="button"
            onClick={handleDeleteFile}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-danger hover:bg-darkHover"
        >
            <MdDelete size={20} />
            Delete
        </button>
    </div>
)

const DirectoryMenu = ({
    top,
    left,
    handleRenameDirectory,
    handleDeleteDirectory,
    handleNewFile,
    handleNewFolder,
}: {
    top: number
    left: number
    handleRenameDirectory: (e: MouseEvent) => void
    handleDeleteDirectory: (e: MouseEvent) => void
    handleNewFile: (e: MouseEvent) => void
    handleNewFolder: (e: MouseEvent) => void
}) => (
    <div
        className="absolute z-10 w-[160px] rounded-md border border-darkHover bg-dark p-1"
        style={{ top, left }}
    >
        <button
            type="button"
            onClick={handleNewFile}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 hover:bg-darkHover"
        >
            <RiFileAddLine size={18} />
            New File
        </button>
        <button
            type="button"
            onClick={handleNewFolder}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 hover:bg-darkHover"
        >
            <RiFolderAddLine size={18} />
            New Folder
        </button>
        <hr className="my-1 border-darkHover" />
        <button
            type="button"
            onClick={handleRenameDirectory}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 hover:bg-darkHover"
        >
            <PiPencilSimpleFill size={18} />
            Rename
        </button>
        <button
            type="button"
            onClick={handleDeleteDirectory}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-danger hover:bg-darkHover"
        >
            <MdDelete size={20} />
            Delete
        </button>
    </div>
)

export default FileStructureView
