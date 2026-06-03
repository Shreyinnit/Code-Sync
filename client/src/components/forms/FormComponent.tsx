import { useAppContext } from "@/context/AppContext"
import { useSocket } from "@/context/SocketContext"
import { SocketEvent } from "@/types/socket"
import { USER_STATUS, User } from "@/types/user"
import { ChangeEvent, FormEvent, useEffect, useRef } from "react"
import { toast } from "react-hot-toast"
import { useLocation, useNavigate } from "react-router-dom"
import { v4 as uuidv4 } from "uuid"
import logo from "@/assets/logo.svg"

const FormComponent = () => {
    const location = useLocation()
    const { currentUser, setCurrentUser, status, setStatus } = useAppContext()
    const { socket } = useSocket()

    const usernameRef = useRef<HTMLInputElement | null>(null)
    // Ref to currentUser to avoid stale-closure / re-run loops in effects
    const currentUserRef = useRef<User>(currentUser)
    currentUserRef.current = currentUser
    // Track whether this mount has already redirected after join, so we can
    // distinguish "first join from this page" from "user came back here after
    // a prior session" — fixes the rejoin disconnect loop.
    const hasNavigatedRef = useRef(false)
    const navigate = useNavigate()

    const createNewRoomId = () => {
        setCurrentUser({ ...currentUser, roomId: uuidv4() })
        toast.success("Created a new Room Id")
        usernameRef.current?.focus()
    }

    const handleInputChanges = (e: ChangeEvent<HTMLInputElement>) => {
        const name = e.target.name
        const value = e.target.value
        setCurrentUser({ ...currentUser, [name]: value })
    }

    const validateForm = () => {
        if (currentUser.username.trim().length === 0) {
            toast.error("Enter your username")
            return false
        }
        if (currentUser.roomId.trim().length === 0) {
            toast.error("Enter a room id")
            return false
        }
        if (currentUser.roomId.trim().length < 5) {
            toast.error("Room Id must be at least 5 characters long")
            return false
        }
        if (currentUser.username.trim().length < 3) {
            toast.error("Username must be at least 3 characters long")
            return false
        }
        return true
    }

    const joinRoom = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (status === USER_STATUS.ATTEMPTING_JOIN) return
        if (!validateForm()) return
        toast.loading("Joining room...")
        setStatus(USER_STATUS.ATTEMPTING_JOIN)
        socket.emit(SocketEvent.JOIN_REQUEST, currentUser)
    }

    // On mount: clean any stale session state from a previous join.
    useEffect(() => {
        // Wipe legacy redirect flag if any older build set it
        sessionStorage.removeItem("redirect")
        if (status === USER_STATUS.JOINED && !hasNavigatedRef.current) {
            setStatus(USER_STATUS.INITIAL)
            if (socket.connected) socket.disconnect()
            socket.connect()
        }
        // We only want this to run once on mount
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // Pre-fill room ID from navigation state without a re-run loop.
    useEffect(() => {
        const roomId = location.state?.roomId as string | undefined
        if (!roomId) return
        const prev = currentUserRef.current
        if (prev.roomId.length > 0) return
        setCurrentUser({ ...prev, roomId })
        toast.success("Enter your username")
    }, [location.state?.roomId, setCurrentUser])

    // Navigate to /editor/:roomId when join is accepted.
    useEffect(() => {
        if (status === USER_STATUS.JOINED && !hasNavigatedRef.current) {
            hasNavigatedRef.current = true
            toast.dismiss()
            navigate(`/editor/${currentUserRef.current.roomId}`, {
                state: { username: currentUserRef.current.username },
            })
        }
    }, [status, navigate])

    // Ensure socket is connected when status indicates we should be online.
    useEffect(() => {
        if (status === USER_STATUS.DISCONNECTED && !socket.connected) {
            socket.connect()
        }
    }, [status, socket])

    return (
        <div className="flex w-full max-w-[500px] flex-col items-center justify-center gap-4 p-4 sm:w-[500px] sm:p-8">
            <img src={logo} alt="Logo" className="w-full" />
            <form onSubmit={joinRoom} className="flex w-full flex-col gap-4">
                <input
                    type="text"
                    name="roomId"
                    placeholder="Room Id"
                    className="w-full rounded-md border border-gray-500 bg-darkHover px-3 py-3 focus:outline-none"
                    onChange={handleInputChanges}
                    value={currentUser.roomId}
                />
                <input
                    type="text"
                    name="username"
                    placeholder="Username"
                    className="w-full rounded-md border border-gray-500 bg-darkHover px-3 py-3 focus:outline-none"
                    onChange={handleInputChanges}
                    value={currentUser.username}
                    ref={usernameRef}
                />
                <button
                    type="submit"
                    className="mt-2 w-full rounded-md bg-primary px-8 py-3 text-lg font-semibold text-black"
                >
                    Join
                </button>
            </form>
            <button
                className="cursor-pointer select-none underline"
                onClick={createNewRoomId}
            >
                Generate Unique Room Id
            </button>
        </div>
    )
}

export default FormComponent
