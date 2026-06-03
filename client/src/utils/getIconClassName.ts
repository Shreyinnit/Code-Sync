import { getIconForFile } from "vscode-icons-js"

const FALLBACK_ICON = "vscode-icons:file-type-text"

export const getIconClassName = (name: string): string => {
    const raw = getIconForFile(name)
    if (!raw) return FALLBACK_ICON
    const icon = raw.replace(/_/g, "-").split(".")[0]
    return icon ? `vscode-icons:${icon}` : FALLBACK_ICON
}
