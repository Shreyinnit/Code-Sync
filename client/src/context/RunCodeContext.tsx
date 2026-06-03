import axiosInstance from "@/api/"
import { Language, RunContext as RunContextType } from "@/types/run"
import langMap from "lang-map"
import {
    ReactNode,
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react"
import toast from "react-hot-toast"
import { useFileSystem } from "./FileContext"

const RunCodeContext = createContext<RunContextType | null>(null)

export const useRunCode = () => {
    const context = useContext(RunCodeContext)
    if (context === null) {
        throw new Error(
            "useRunCode must be used within a RunCodeContextProvider",
        )
    }
    return context
}

const emptyLanguage: Language = { language: "", version: "", aliases: [] }

const RunCodeContextProvider = ({ children }: { children: ReactNode }) => {
    const { activeFile } = useFileSystem()
    const [input, setInput] = useState<string>("")
    const [output, setOutput] = useState<string>("")
    const [isRunning, setIsRunning] = useState<boolean>(false)
    const [isLoadingLanguages, setIsLoadingLanguages] = useState<boolean>(false)
    const [languagesError, setLanguagesError] = useState<boolean>(false)
    const [supportedLanguages, setSupportedLanguages] = useState<Language[]>([])
    const [selectedLanguage, setSelectedLanguage] =
        useState<Language>(emptyLanguage)

    const fetchSupportedLanguages = useCallback(async () => {
        try {
            setIsLoadingLanguages(true)
            setLanguagesError(false)
            const { data } = await axiosInstance.get("/runtimes")
            setSupportedLanguages(data)
        } catch {
            setLanguagesError(true)
            toast.error("Failed to fetch supported languages. Check your connection.")
        } finally {
            setIsLoadingLanguages(false)
        }
    }, [])

    useEffect(() => {
        fetchSupportedLanguages()
    }, [fetchSupportedLanguages])

    // Auto-detect language from the active file's extension
    useEffect(() => {
        if (supportedLanguages.length === 0 || !activeFile?.name) return

        const extension = activeFile.name.split(".").pop()
        if (!extension) {
            setSelectedLanguage(emptyLanguage)
            return
        }

        const languageName = langMap.languages(extension)
        const match = supportedLanguages.find(
            (lang) =>
                lang.aliases.includes(extension) ||
                (languageName &&
                    languageName.some(
                        (n) => n.toLowerCase() === lang.language.toLowerCase(),
                    )),
        )
        setSelectedLanguage(match ?? emptyLanguage)
    }, [activeFile?.name, supportedLanguages])

    const runCode = async () => {
        if (!activeFile) {
            return toast.error("Please open a file first")
        }
        if (!selectedLanguage.language) {
            return toast.error(
                "Language not detected. Please select one from the dropdown.",
            )
        }

        setIsRunning(true)
        toast.loading("Running code…")

        try {
            const { language, version } = selectedLanguage
            const response = await axiosInstance.post("/execute", {
                language,
                version,
                files: [
                    { name: activeFile.name, content: activeFile.content },
                ],
                stdin: input,
            })

            const { stderr, stdout } = response.data.run
            setOutput(stderr || stdout || "(no output)")
            toast.dismiss()
        } catch (error: unknown) {
            const errData =
                (error as { response?: { data?: { message?: string; error?: string } } })
                    ?.response?.data
            toast.dismiss()
            toast.error(errData?.message || errData?.error || "Failed to run the code")
            setOutput(errData?.error || "Execution failed. Check the console for details.")
        } finally {
            setIsRunning(false)
            toast.dismiss()
        }
    }

    return (
        <RunCodeContext.Provider
            value={{
                setInput,
                output,
                isRunning,
                isLoadingLanguages,
                languagesError,
                retryLoadLanguages: fetchSupportedLanguages,
                supportedLanguages,
                selectedLanguage,
                setSelectedLanguage,
                runCode,
            }}
        >
            {children}
        </RunCodeContext.Provider>
    )
}

export { RunCodeContextProvider }
export default RunCodeContext
