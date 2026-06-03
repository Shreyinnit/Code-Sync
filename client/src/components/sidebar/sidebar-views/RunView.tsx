import { useRunCode } from "@/context/RunCodeContext"
import useResponsive from "@/hooks/useResponsive"
import { ChangeEvent } from "react"
import toast from "react-hot-toast"
import { LuCopy, LuRefreshCw } from "react-icons/lu"
import { PiCaretDownBold, PiPlayFill } from "react-icons/pi"

function RunView() {
    const { viewHeight } = useResponsive()
    const {
        setInput,
        output,
        isRunning,
        isLoadingLanguages,
        languagesError,
        retryLoadLanguages,
        supportedLanguages,
        selectedLanguage,
        setSelectedLanguage,
        runCode,
    } = useRunCode()

    const handleLanguageChange = (e: ChangeEvent<HTMLSelectElement>) => {
        setSelectedLanguage(JSON.parse(e.target.value))
    }

    const copyOutput = () => {
        if (!output) return
        navigator.clipboard.writeText(output)
        toast.success("Output copied to clipboard")
    }

    const noLanguage = !selectedLanguage.language

    return (
        <div
            className="flex flex-col items-center gap-2 p-4"
            style={{ height: viewHeight }}
        >
            <h1 className="view-title">Run Code</h1>

            <div className="flex h-[90%] w-full flex-col items-end gap-2 md:h-[92%]">

                {/* Language selector */}
                <div className="relative w-full">
                    {isLoadingLanguages ? (
                        <div className="flex w-full items-center gap-2 rounded-md bg-darkHover px-4 py-2 text-gray-400">
                            <LuRefreshCw size={14} className="animate-spin" />
                            Loading languages…
                        </div>
                    ) : languagesError ? (
                        <div className="flex w-full items-center justify-between rounded-md bg-darkHover px-4 py-2 text-red-400">
                            <span>Failed to load languages</span>
                            <button
                                onClick={retryLoadLanguages}
                                className="flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-darkHover text-primary"
                            >
                                <LuRefreshCw size={12} /> Retry
                            </button>
                        </div>
                    ) : (
                        <>
                            <select
                                className="w-full rounded-md border-none bg-darkHover px-4 py-2 text-white outline-none"
                                value={JSON.stringify(selectedLanguage)}
                                onChange={handleLanguageChange}
                            >
                                {noLanguage && (
                                    <option value={JSON.stringify(selectedLanguage)}>
                                        — Select language —
                                    </option>
                                )}
                                {[...supportedLanguages]
                                    .sort((a, b) =>
                                        a.language.localeCompare(b.language),
                                    )
                                    .map((lang, i) => (
                                        <option
                                            key={i}
                                            value={JSON.stringify(lang)}
                                        >
                                            {lang.language}
                                            {lang.version
                                                ? ` (${lang.version})`
                                                : ""}
                                        </option>
                                    ))}
                            </select>
                            <PiCaretDownBold
                                size={16}
                                className="absolute bottom-3 right-4 z-10 text-white pointer-events-none"
                            />
                        </>
                    )}
                </div>

                {/* Language warning */}
                {noLanguage && !isLoadingLanguages && !languagesError && (
                    <p className="w-full text-xs text-yellow-400">
                        Language not auto-detected. Select one above.
                    </p>
                )}

                {/* stdin */}
                <textarea
                    className="min-h-[100px] w-full resize-none rounded-md border-none bg-darkHover p-2 text-white outline-none placeholder-gray-500"
                    placeholder="stdin — type your input here…"
                    onChange={(e) => setInput(e.target.value)}
                />

                {/* Run button */}
                <button
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-primary p-2 font-bold text-black outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={runCode}
                    disabled={isRunning || noLanguage || isLoadingLanguages}
                >
                    {isRunning ? (
                        <>
                            <LuRefreshCw size={16} className="animate-spin" />
                            Running…
                        </>
                    ) : (
                        <>
                            <PiPlayFill size={16} />
                            Run
                        </>
                    )}
                </button>

                {/* Output header */}
                <label className="flex w-full items-center justify-between">
                    <span>Output</span>
                    <button
                        onClick={copyOutput}
                        title="Copy Output"
                        disabled={!output}
                        className="disabled:opacity-40"
                    >
                        <LuCopy size={18} className="cursor-pointer text-white" />
                    </button>
                </label>

                {/* Output panel */}
                <div className="w-full flex-grow overflow-y-auto rounded-md bg-darkHover p-3 text-white">
                    <code>
                        <pre className="text-wrap text-sm leading-relaxed">
                            {output || (
                                <span className="text-gray-500 italic">
                                    Output will appear here after you run the code
                                </span>
                            )}
                        </pre>
                    </code>
                </div>
            </div>
        </div>
    )
}

export default RunView
