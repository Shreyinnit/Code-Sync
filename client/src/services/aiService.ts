const API_KEY = import.meta.env.VITE_API_KEY;
const API_URL = "https://api.groq.com/openai/v1/chat/completions";

export async function getAIResponse(message: string): Promise<{ response?: string; error?: string }> {
    if (!API_KEY) {
        return {
            error: "API Key not found. Please pass a valid API key."
        };
    }
    
    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_KEY}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: "llama-3.1-8b-instant",
                messages: [
                    {
                        role: "user",
                        content: message
                    }
                ],
                temperature: 0.7,
                max_tokens: 2048,
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            console.error('API Error Details:', errorData);
            throw new Error(errorData.error?.message || 'Failed to get AI response');
        }

        const data = await response.json();
        if (!data.choices?.[0]?.message?.content) {
            throw new Error('No response generated');
        }

        return { 
            response: data.choices[0].message.content
        };
    } catch (error) {
        console.error('AI Service Error:', error);
        return {
            error: error instanceof Error 
                ? `Error: ${error.message}` 
                : "Failed to get AI response"
        };
    }
} 