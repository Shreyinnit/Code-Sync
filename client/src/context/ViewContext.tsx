import ChatsView from "@/components/sidebar/sidebar-views/ChatsView"
import FilesView from "@/components/sidebar/sidebar-views/FilesView"
import RunView from "@/components/sidebar/sidebar-views/RunView"
import SettingsView from "@/components/sidebar/sidebar-views/SettingsView"
import UsersView from "@/components/sidebar/sidebar-views/UsersView"
import useWindowDimensions from "@/hooks/useWindowDimensions"
import { VIEWS, ViewContext as ViewContextType } from "@/types/view"
import { ReactNode, createContext, useContext, useEffect, useMemo, useState } from "react"
import { IoSettingsOutline } from "react-icons/io5"
import { LuFiles } from "react-icons/lu"
import { PiChats, PiPlay, PiUsers } from "react-icons/pi"

const ViewContext = createContext<ViewContextType | null>(null)

export const useViews = (): ViewContextType => {
    const context = useContext(ViewContext)
    if (!context) {
        throw new Error("useViews must be used within a ViewContextProvider")
    }
    return context
}

function ViewContextProvider({ children }: { children: ReactNode }) {
    const { isMobile } = useWindowDimensions()
    const [activeView, setActiveView] = useState<VIEWS>(VIEWS.FILES)
    const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(!isMobile)

    // Keep sidebar open/closed in sync when the viewport crosses the mobile breakpoint
    useEffect(() => {
        setIsSidebarOpen((prev) => {
            // Only auto-update if the user hasn't manually toggled it
            // (auto-close on mobile, auto-open on desktop when transitioning)
            if (isMobile && prev) return false
            if (!isMobile && !prev) return true
            return prev
        })
    }, [isMobile])
    const viewComponents = useMemo(
        () => ({
            [VIEWS.FILES]: <FilesView />,
            [VIEWS.CLIENTS]: <UsersView />,
            [VIEWS.SETTINGS]: <SettingsView />,
            [VIEWS.CHATS]: <ChatsView />,
            [VIEWS.RUN]: <RunView />,
        }),
        [],
    )
    const viewIcons = useMemo(
        () => ({
            [VIEWS.FILES]: <LuFiles size={28} />,
            [VIEWS.CLIENTS]: <PiUsers size={30} />,
            [VIEWS.SETTINGS]: <IoSettingsOutline size={28} />,
            [VIEWS.CHATS]: <PiChats size={30} />,
            [VIEWS.RUN]: <PiPlay size={28} />,
        }),
        [],
    )

    return (
        <ViewContext.Provider
            value={{
                activeView,
                setActiveView,
                isSidebarOpen,
                setIsSidebarOpen,
                viewComponents,
                viewIcons,
            }}
        >
            {children}
        </ViewContext.Provider>
    )
}

export { ViewContextProvider }
export default ViewContext
