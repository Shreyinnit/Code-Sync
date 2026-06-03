import { DrawingData } from "@/types/app"
import {
    SocketContext as SocketContextType,
    SocketEvent,
    SocketId,
} from "@/types/socket"
import { RemoteUser, USER_STATUS, User } from "@/types/user"
import { BACKEND_URL } from "@/utils/backendUrl"
import { getUserColor } from "@/utils/file"
import {
    ReactNode,
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
} from "react"
import { toast } from "react-hot-toast"
import { Socket, io } from "socket.io-client"
import { useAppContext } from "./AppContext"

const SocketContext = createContext<SocketContextType | null>(null)

export const useSocket = (): SocketContextType => {
    const context = useContext(SocketContext)
    if (!context) {
        throw new Error("useSocket must be used within a SocketProvider")
    }
    return context
}

const SocketProvider = ({ children }: { children: ReactNode }) => {
    const {
        setUsers,
        setStatus,
        setCurrentUser,
        drawingData,
        setDrawingData,
    } = useAppContext()

    // Keep a stable ref so handleRequestDrawing always reads the latest
    // drawingData without needing it as a useCallback/useEffect dependency
    // (which would cause all socket listeners to re-register on every stroke).
    const drawingDataRef = useRef<DrawingData>(drawingData)
    useEffect(() => {
        drawingDataRef.current = drawingData
    }, [drawingData])
    const socket: Socket = useMemo(
        () =>
            io(BACKEND_URL, {
                transports: ["websocket", "polling"],
                timeout: 20000,
                reconnectionAttempts: 5,
                reconnectionDelay: 1000,
            }),
        [],
    )

    const handleError = useCallback(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (err: any) => {
            console.log("socket error", err)
            setStatus(USER_STATUS.CONNECTION_FAILED)
            toast.dismiss()
            toast.error("Failed to connect to the server")
        },
        [setStatus],
    )

    const handleUsernameExist = useCallback(() => {
        toast.dismiss()
        setStatus(USER_STATUS.INITIAL)
        toast.error(
            "The username you chose already exists in the room. Please choose a different username.",
        )
    }, [setStatus])

    const handleJoiningAccept = useCallback(
        ({ user, users }: { user: User; users: RemoteUser[] }) => {
            setCurrentUser(user)
            setUsers(users.map((u) => ({ ...u, color: getUserColor(u.username) })))
            toast.dismiss()
            setStatus(USER_STATUS.JOINED)

            if (users.length > 1) {
                toast.loading("Syncing data, please wait...")
            }
        },
        [setCurrentUser, setStatus, setUsers],
    )

    const handleUserLeft = useCallback(
        ({ user }: { user: User }) => {
            toast.success(`${user.username} left the room`)
            setUsers((prev) => prev.filter((u) => u.username !== user.username))
        },
        [setUsers],
    )

    const handleRequestDrawing = useCallback(
        ({ socketId }: { socketId: SocketId }) => {
            socket.emit(SocketEvent.SYNC_DRAWING, {
                socketId,
                drawingData: drawingDataRef.current,
            })
        },
        [socket],
    )

    const handleDrawingSync = useCallback(
        ({ drawingData }: { drawingData: DrawingData }) => {
            setDrawingData(drawingData)
        },
        [setDrawingData],
    )

    // Stable refs so socket listeners are registered ONCE per socket connection
    const handlersRef = useRef({
        handleError,
        handleUsernameExist,
        handleJoiningAccept,
        handleUserLeft,
        handleRequestDrawing,
        handleDrawingSync,
    })
    handlersRef.current = {
        handleError,
        handleUsernameExist,
        handleJoiningAccept,
        handleUserLeft,
        handleRequestDrawing,
        handleDrawingSync,
    }

    useEffect(() => {
        const handleConnect = () => console.log("Socket connected:", socket.id)
        const handleDisconnect = (reason: string) =>
            console.log("Socket disconnected:", reason)
        const handleConnectError = (error: Error) => {
            console.error("Connection error:", error)
            handlersRef.current.handleError(error)
        }
        const onUsernameExists = () => handlersRef.current.handleUsernameExist()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const onJoinAccepted = (p: any) =>
            handlersRef.current.handleJoiningAccept(p)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const onUserLeft = (p: any) => handlersRef.current.handleUserLeft(p)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const onRequestDrawing = (p: any) =>
            handlersRef.current.handleRequestDrawing(p)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const onSyncDrawing = (p: any) =>
            handlersRef.current.handleDrawingSync(p)

        socket.on("connect", handleConnect)
        socket.on("disconnect", handleDisconnect)
        socket.on("connect_error", handleConnectError)
        socket.on(SocketEvent.USERNAME_EXISTS, onUsernameExists)
        socket.on(SocketEvent.JOIN_ACCEPTED, onJoinAccepted)
        socket.on(SocketEvent.USER_DISCONNECTED, onUserLeft)
        socket.on(SocketEvent.REQUEST_DRAWING, onRequestDrawing)
        socket.on(SocketEvent.SYNC_DRAWING, onSyncDrawing)

        return () => {
            socket.off("connect", handleConnect)
            socket.off("disconnect", handleDisconnect)
            socket.off("connect_error", handleConnectError)
            socket.off(SocketEvent.USERNAME_EXISTS, onUsernameExists)
            socket.off(SocketEvent.JOIN_ACCEPTED, onJoinAccepted)
            socket.off(SocketEvent.USER_DISCONNECTED, onUserLeft)
            socket.off(SocketEvent.REQUEST_DRAWING, onRequestDrawing)
            socket.off(SocketEvent.SYNC_DRAWING, onSyncDrawing)
        }
    }, [socket])

    return (
        <SocketContext.Provider
            value={{
                socket,
            }}
        >
            {children}
        </SocketContext.Provider>
    )
}

export { SocketProvider }
export default SocketContext
