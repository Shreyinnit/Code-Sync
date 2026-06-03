import express, { Response, Request } from "express"
import dotenv from "dotenv"
import http from "http"
import cors from "cors"
import { SocketEvent, SocketId } from "./types/socket"
import { USER_CONNECTION_STATUS, User } from "./types/user"
import { Server } from "socket.io"
import path from "path"
import fs from "fs"
import os from "os"
import { spawn } from "child_process"

dotenv.config()

const app = express()

app.use(express.json())

const configuredCorsOrigins = (process.env.CORS_ORIGIN || "")
	.split(",")
	.map((origin) => origin.trim())
	.filter(Boolean)
const allowedOrigins = Array.from(
	new Set([
		"http://localhost:3000",
		"http://localhost:5173",
		...configuredCorsOrigins,
	])
)
const isAllowedOrigin = (origin?: string) =>
	!origin || allowedOrigins.includes(origin)

app.use(
	cors({
		origin: (origin, callback) => {
			if (isAllowedOrigin(origin)) {
				callback(null, true)
				return
			}
			callback(new Error(`Origin ${origin} is not allowed by CORS`))
		},
		methods: ["GET", "POST"],
		credentials: true,
	}),
)

app.use(express.static(path.join(__dirname, "..", "public"))) // Serve static files

const server = http.createServer(app)

const io = new Server(server, {
	cors: {
		origin: (origin, callback) => {
			if (isAllowedOrigin(origin)) {
				callback(null, true)
				return
			}
			callback(new Error(`Origin ${origin} is not allowed by CORS`))
		},
		methods: ["GET", "POST"],
		credentials: true,
	},
	transports: ["websocket", "polling"], // Ensure WebSocket is included
	maxHttpBufferSize: 1e8,
	pingTimeout: 60000,
	pingInterval: 25000, // Add ping interval to keep connection alive
})

let userSocketMap: User[] = []

// Function to get all users in a room
function getUsersInRoom(roomId: string): User[] {
	return userSocketMap.filter((user) => user.roomId === roomId)
}

// Function to get room id by socket id
function getRoomId(socketId: SocketId): string | null {
	const roomId = userSocketMap.find(
		(user) => user.socketId === socketId
	)?.roomId

	if (!roomId) {
		console.error("Room ID is undefined for socket ID:", socketId)
		return null
	}
	return roomId
}

function getUserBySocketId(socketId: SocketId): User | null {
	const user = userSocketMap.find((user) => user.socketId === socketId)
	if (!user) {
		console.error("User not found for socket ID:", socketId)
		return null
	}
	return user
}

io.on("connection", (socket) => {
	// Handle user actions
	socket.on(SocketEvent.JOIN_REQUEST, ({ roomId, username }) => {
		// Check is username exist in the room
		const isUsernameExist = getUsersInRoom(roomId).filter(
			(u) => u.username === username
		)
		if (isUsernameExist.length > 0) {
			io.to(socket.id).emit(SocketEvent.USERNAME_EXISTS)
			return
		}

		const user = {
			username,
			roomId,
			status: USER_CONNECTION_STATUS.ONLINE,
			cursorPosition: 0,
			typing: false,
			socketId: socket.id,
			currentFile: null,
		}
		userSocketMap.push(user)
		socket.join(roomId)
		socket.broadcast.to(roomId).emit(SocketEvent.USER_JOINED, { user })
		const users = getUsersInRoom(roomId)
		io.to(socket.id).emit(SocketEvent.JOIN_ACCEPTED, { user, users })
	})

	socket.on("disconnecting", () => {
		const user = getUserBySocketId(socket.id)
		if (!user) return
		const roomId = user.roomId
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.USER_DISCONNECTED, { user })
		userSocketMap = userSocketMap.filter((u) => u.socketId !== socket.id)
		socket.leave(roomId)
	})

	// Handle file actions
	socket.on(
		SocketEvent.SYNC_FILE_STRUCTURE,
		({ fileStructure, openFiles, activeFile, socketId }) => {
			io.to(socketId).emit(SocketEvent.SYNC_FILE_STRUCTURE, {
				fileStructure,
				openFiles,
				activeFile,
			})
		}
	)

	socket.on(
		SocketEvent.DIRECTORY_CREATED,
		({ parentDirId, newDirectory }) => {
			const roomId = getRoomId(socket.id)
			if (!roomId) return
			socket.broadcast.to(roomId).emit(SocketEvent.DIRECTORY_CREATED, {
				parentDirId,
				newDirectory,
			})
		}
	)

	socket.on(SocketEvent.DIRECTORY_UPDATED, ({ dirId, children }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.DIRECTORY_UPDATED, {
			dirId,
			children,
		})
	})

	socket.on(SocketEvent.DIRECTORY_RENAMED, ({ dirId, newName }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.DIRECTORY_RENAMED, {
			dirId,
			newName,
		})
	})

	socket.on(SocketEvent.DIRECTORY_DELETED, ({ dirId }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.DIRECTORY_DELETED, { dirId })
	})

	socket.on(SocketEvent.FILE_CREATED, ({ parentDirId, newFile }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.FILE_CREATED, { parentDirId, newFile })
	})

	socket.on(SocketEvent.FILE_UPDATED, ({ fileId, newContent, editRanges }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		const user = getUserBySocketId(socket.id)
		socket.broadcast.to(roomId).emit(SocketEvent.FILE_UPDATED, {
			fileId,
			newContent,
			editRanges,
			username: user?.username,
		})
	})

	socket.on(SocketEvent.FILE_RENAMED, ({ fileId, newName }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.FILE_RENAMED, {
			fileId,
			newName,
		})
	})

	socket.on(SocketEvent.FILE_DELETED, ({ fileId }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.FILE_DELETED, { fileId })
	})

	// Handle user status
	socket.on(SocketEvent.USER_OFFLINE, ({ socketId }) => {
		userSocketMap = userSocketMap.map((user) => {
			if (user.socketId === socketId) {
				return { ...user, status: USER_CONNECTION_STATUS.OFFLINE }
			}
			return user
		})
		const roomId = getRoomId(socketId)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.USER_OFFLINE, { socketId })
	})

	socket.on(SocketEvent.USER_ONLINE, ({ socketId }) => {
		userSocketMap = userSocketMap.map((user) => {
			if (user.socketId === socketId) {
				return { ...user, status: USER_CONNECTION_STATUS.ONLINE }
			}
			return user
		})
		const roomId = getRoomId(socketId)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.USER_ONLINE, { socketId })
	})

	// Handle chat actions
	socket.on(SocketEvent.SEND_MESSAGE, ({ message }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.RECEIVE_MESSAGE, { message })
	})

	// Handle cursor position
	socket.on(SocketEvent.TYPING_START, ({ cursorPosition, fileId }) => {
		userSocketMap = userSocketMap.map((user) => {
			if (user.socketId === socket.id) {
				return { ...user, typing: true, cursorPosition, currentFile: fileId || null }
			}
			return user
		})
		const user = getUserBySocketId(socket.id)
		if (!user) return
		const roomId = user.roomId
		socket.broadcast.to(roomId).emit(SocketEvent.TYPING_START, { user })
	})

	socket.on(SocketEvent.TYPING_PAUSE, () => {
		userSocketMap = userSocketMap.map((user) => {
			if (user.socketId === socket.id) {
				return { ...user, typing: false }
			}
			return user
		})
		const user = getUserBySocketId(socket.id)
		if (!user) return
		const roomId = user.roomId
		socket.broadcast.to(roomId).emit(SocketEvent.TYPING_PAUSE, { user })
	})

	socket.on(SocketEvent.REQUEST_DRAWING, () => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.REQUEST_DRAWING, { socketId: socket.id })
	})

	socket.on(SocketEvent.SYNC_DRAWING, ({ drawingData, socketId }) => {
		socket.broadcast
			.to(socketId)
			.emit(SocketEvent.SYNC_DRAWING, { drawingData })
	})

	socket.on(SocketEvent.DRAWING_UPDATE, ({ snapshot }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.DRAWING_UPDATE, {
			snapshot,
		})
	})
})

// Socket.IO Server does not reliably emit a top-level "error" event.
// Use the engine-level hook for low-level connection errors if needed:
// io.engine.on("connection_error", (err) => console.error(err))

// ---------------------------------------------------------------------------
// Local code execution endpoints (replaces the now-gated public Piston API).
// Spawns the appropriate interpreter as a child process with a strict timeout.
// ---------------------------------------------------------------------------

interface RuntimeConfig {
	language: string
	version: string
	aliases: string[]
	cmd: string
	args?: string[]
	ext: string
}

// Languages we can execute locally (require the interpreter to be installed)
const LOCAL_RUNTIMES: RuntimeConfig[] = [
	{
		language: "javascript",
		version: "local-node",
		aliases: ["js", "node", "node-js"],
		cmd: "node",
		ext: "js",
	},
	{
		language: "typescript",
		version: "local-tsx",
		aliases: ["ts", "node-ts"],
		// `npx --no-install tsx` runs TS if tsx is available, otherwise falls
		// back to ts-node. If neither is installed, execution will report the
		// error in stderr.
		cmd: "npx",
		args: ["--yes", "tsx"],
		ext: "ts",
	},
	{
		language: "python",
		version: "local-python3",
		aliases: ["py", "py3", "python3"],
		cmd: "python3",
		ext: "py",
	},
	{
		language: "bash",
		version: "local-bash",
		aliases: ["sh"],
		cmd: "bash",
		ext: "sh",
	},
]

// Public list of runtimes (without internal cmd/args)
app.get("/api/runtimes", (_req: Request, res: Response) => {
	res.json(
		LOCAL_RUNTIMES.map(({ language, version, aliases }) => ({
			language,
			version,
			aliases,
		})),
	)
})

const EXEC_TIMEOUT_MS = 8000
const MAX_OUTPUT_BYTES = 200_000

app.post("/api/execute", (req: Request, res: Response) => {
	const { language, files, stdin } = req.body as {
		language?: string
		files?: { name?: string; content?: string }[]
		stdin?: string
	}

	if (!language) return res.status(400).json({ message: "Missing language" })
	if (!Array.isArray(files) || files.length === 0) {
		return res.status(400).json({ message: "No files provided" })
	}

	const cfg = LOCAL_RUNTIMES.find(
		(r) =>
			r.language === language ||
			r.aliases.includes(language.toLowerCase()),
	)
	if (!cfg) {
		return res.status(400).json({
			message: `Language "${language}" is not supported by this local server. Supported: ${LOCAL_RUNTIMES.map((r) => r.language).join(", ")}.`,
		})
	}

	const file = files[0]
	const content = file?.content ?? ""

	// Write code to a temp file we can pass to the interpreter
	const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "coderun-"))
	const fileName = file?.name && /^[\w.-]+$/.test(file.name)
		? file.name
		: `script.${cfg.ext}`
	const filePath = path.join(tmpDir, fileName)
	fs.writeFileSync(filePath, content)

	const child = spawn(cfg.cmd, [...(cfg.args || []), filePath], {
		stdio: ["pipe", "pipe", "pipe"],
		// Inherit a minimal env so npx can find the user's PATH
		env: process.env,
	})

	let stdout = ""
	let stderr = ""
	let truncated = false
	let finished = false

	const append = (which: "out" | "err", chunk: Buffer) => {
		const text = chunk.toString()
		if (which === "out") {
			if (stdout.length + text.length > MAX_OUTPUT_BYTES) {
				stdout += text.slice(0, MAX_OUTPUT_BYTES - stdout.length)
				truncated = true
			} else {
				stdout += text
			}
		} else {
			if (stderr.length + text.length > MAX_OUTPUT_BYTES) {
				stderr += text.slice(0, MAX_OUTPUT_BYTES - stderr.length)
				truncated = true
			} else {
				stderr += text
			}
		}
	}

	child.stdout.on("data", (d) => append("out", d))
	child.stderr.on("data", (d) => append("err", d))

	// Write stdin if provided
	if (typeof stdin === "string" && stdin.length > 0) {
		try {
			child.stdin.write(stdin)
		} catch {
			// Ignore — interpreter may have closed stdin
		}
	}
	child.stdin.end()

	const killTimer = setTimeout(() => {
		if (!finished) {
			child.kill("SIGKILL")
			stderr += `\n[Process killed after ${EXEC_TIMEOUT_MS}ms timeout]`
		}
	}, EXEC_TIMEOUT_MS)

	const cleanup = () => {
		clearTimeout(killTimer)
		try {
			fs.rmSync(tmpDir, { recursive: true, force: true })
		} catch {
			// ignore cleanup failure
		}
	}

	child.on("close", (code, signal) => {
		if (finished) return
		finished = true
		cleanup()
		if (truncated) stderr += "\n[Output truncated]"
		res.json({
			language: cfg.language,
			version: cfg.version,
			run: {
				stdout,
				stderr,
				code,
				signal,
				output: (stdout + stderr).trim(),
			},
		})
	})

	child.on("error", (err: NodeJS.ErrnoException) => {
		if (finished) return
		finished = true
		cleanup()
		const hint =
			err.code === "ENOENT"
				? `\n[Interpreter "${cfg.cmd}" is not installed on this machine]`
				: ""
		res.json({
			language: cfg.language,
			version: cfg.version,
			run: {
				stdout: "",
				stderr: (err.message || "Execution failed") + hint,
				code: 1,
				signal: null,
				output: (err.message || "Execution failed") + hint,
			},
		})
	})
})

const PORT = process.env.PORT || 3000

app.get("/", (req: Request, res: Response) => {
	// Send the index.html file
	res.sendFile(path.join(__dirname, "..", "public", "index.html"))
})

server.listen(PORT, () => {
	console.log(`Listening on port ${PORT}`)
})
