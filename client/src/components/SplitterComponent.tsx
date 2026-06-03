import { useViews } from "@/context/ViewContext"
import useLocalStorage from "@/hooks/useLocalStorage"
import useWindowDimensions from "@/hooks/useWindowDimensions"
import { ReactNode, useMemo, useRef } from "react"
import Split from "react-split"

function SplitterComponent({ children }: { children: ReactNode }) {
    const { isSidebarOpen } = useViews()
    const { isMobile } = useWindowDimensions()
    const { setItem, getItem } = useLocalStorage()

    const sidebarVisible = isSidebarOpen && !isMobile

    // Memoize all Split props so new array references don't cause Split.js to
    // re-initialise its internal state (which resets pane widths mid-session).
    const sizes = useMemo((): number[] => {
        if (!sidebarVisible) return [0, 100]
        const saved = getItem("editorSizes")
        if (saved) {
            try {
                const parsed: number[] = JSON.parse(saved)
                if (
                    Array.isArray(parsed) &&
                    parsed.length === 2 &&
                    Math.abs(parsed[0] + parsed[1] - 100) < 5
                ) {
                    return parsed
                }
            } catch {
                // ignore corrupt value
            }
        }
        return [30, 70]
    }, [sidebarVisible, getItem])

    const minSize = useMemo(
        (): number[] => (sidebarVisible ? [280, 300] : [0, 0]),
        [sidebarVisible],
    )

    // Avoid passing Infinity — use a very large number instead
    const maxSize = useMemo(
        (): number[] => (sidebarVisible ? [99999, 99999] : [0, 99999]),
        [sidebarVisible],
    )

    // Stable gutter factory (not re-created each render)
    const getGutter = useRef(() => {
        const gutter = document.createElement("div")
        gutter.className = "h-full cursor-e-resizer hidden md:block"
        gutter.style.backgroundColor = "#e1e1ffb3"
        return gutter
    }).current

    const gutterStyle = useMemo(
        () => () => ({
            width: "7px",
            display: sidebarVisible ? "block" : "none",
        }),
        [sidebarVisible],
    )

    const handleGutterDrag = (newSizes: number[]) => {
        setItem("editorSizes", JSON.stringify(newSizes))
    }

    return (
        <Split
            sizes={sizes}
            minSize={minSize}
            maxSize={maxSize}
            gutter={getGutter}
            dragInterval={1}
            direction="horizontal"
            gutterAlign="center"
            cursor="e-resize"
            snapOffset={30}
            gutterStyle={gutterStyle}
            onDrag={handleGutterDrag}
            className="flex h-screen min-h-screen max-w-full items-center justify-center overflow-hidden"
        >
            {children}
        </Split>
    )
}

export default SplitterComponent
