import { RemoteUser } from "@/types/user"
import { StateField } from "@codemirror/state"
import { EditorView, showTooltip } from "@codemirror/view"

export function tooltipField(users: RemoteUser[]) {
    return StateField.define({
        create: () => getCursorTooltips(users),
        update(tooltips, tr) {
            if (!tr.docChanged && !tr.selection) return tooltips
            return getCursorTooltips(users)
        },
        provide: (f) => showTooltip.computeN([f], (state) => state.field(f)),
    })
}

export function getCursorTooltips(users: RemoteUser[]) {
    return users
        .filter((user) => user.typing)
        .map((user) => {
            const color = user.color || "#66b"
            return {
                pos: user.cursorPosition,
                above: true,
                strictSide: true,
                arrow: true,
                create: () => {
                    const dom = document.createElement("div")
                    dom.className = "cm-tooltip-cursor"
                    dom.textContent = user.username
                    dom.style.setProperty("--user-color", color)
                    return { dom }
                },
            }
        })
}

export const cursorTooltipBaseTheme = EditorView.baseTheme({
    ".cm-tooltip.cm-tooltip-cursor": {
        backgroundColor: "var(--user-color, #66b)",
        color: "white",
        border: "none",
        padding: "2px 7px",
        borderRadius: "4px",
        zIndex: "10",
        "& .cm-tooltip-arrow:before": {
            borderTopColor: "var(--user-color, #66b)",
        },
        "& .cm-tooltip-arrow:after": {
            borderTopColor: "transparent",
        },
    },
})
