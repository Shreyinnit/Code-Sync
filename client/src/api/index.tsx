import axios, { AxiosInstance } from "axios"
import { BACKEND_URL } from "@/utils/backendUrl"

// The public Piston API at https://emkc.org/api/v2/piston is now whitelist-only,
// so we run code against our own backend's /api endpoints instead.
const instance: AxiosInstance = axios.create({
    baseURL: `${BACKEND_URL}/api`,
    headers: {
        "Content-Type": "application/json",
    },
})

export default instance
