interface Language {
    language: string
    version: string
    aliases: string[]
}

interface RunContext {
    setInput: (input: string) => void
    output: string
    isRunning: boolean
    isLoadingLanguages: boolean
    languagesError: boolean
    retryLoadLanguages: () => void
    supportedLanguages: Language[]
    selectedLanguage: Language
    setSelectedLanguage: (language: Language) => void
    runCode: () => void
}

export { Language, RunContext }
