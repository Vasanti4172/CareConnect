
import { apiRequest } from "../config/api.js";

const SUPPORTED_LANGUAGES = ["en", "te", "hi", "ta", "ml"];

export function sendDhanviMessage({
    message,
    language = "en",
    history = []
}) {
    const cleanMessage = String(message || "").trim();

    if (!cleanMessage) {
        throw new Error("Please enter a message.");
    }

    if (!SUPPORTED_LANGUAGES.includes(language)) {
        throw new Error("Unsupported language selected.");
    }

    const safeHistory = Array.isArray(history)
        ? history.slice(-6)
        : [];

    return apiRequest("/chatbot/message", {
        method: "POST",
        body: JSON.stringify({
            message: cleanMessage,
            language,
            history: safeHistory
        })
    });
}
