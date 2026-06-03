const envBackendUrl = import.meta.env.VITE_BACKEND_URL?.trim()

const locationHostname =
    typeof window !== "undefined" ? window.location.hostname : ""
const locationOrigin = typeof window !== "undefined" ? window.location.origin : ""

const isLocalDevelopmentHost =
    locationHostname === "localhost" || locationHostname === "127.0.0.1"

const defaultBackendUrl =
    isLocalDevelopmentHost || !locationOrigin
        ? "http://localhost:3000"
        : locationOrigin

export const BACKEND_URL = (envBackendUrl || defaultBackendUrl).replace(
    /\/+$/,
    "",
)
