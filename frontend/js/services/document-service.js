import {
    API_BASE_URL,
    apiRequest,
    getToken
} from "../config/api.js";

export function getDocuments() {
    return apiRequest("/documents");
}

export function uploadDocument(formData) {
    return apiRequest("/documents/upload", {
        method: "POST",
        body: formData
    });
}

export function deleteDocument(documentId) {
    return apiRequest(`/documents/${encodeURIComponent(documentId)}`, {
        method: "DELETE"
    });
}

export async function getDocumentPreview(documentId) {
    const token = getToken();

    if (!token) {
        throw new Error("Your session has expired. Please log in again.");
    }

    let response;

    try {
        response = await fetch(
            `${API_BASE_URL}/documents/${encodeURIComponent(documentId)}/view`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                },
                cache: "no-store"
            }
        );
    } catch {
        throw new Error("Unable to connect to the server. Please try again.");
    }

    if (!response.ok) {
        let message = "Unable to open this document.";

        try {
            const result = await response.json();
            message = result.detail || message;
        } catch {
            // Keep the default message if the response is not JSON.
        }

        throw new Error(message);
    }

    return response.blob();
}
export function processDocument(documentId) {
    return apiRequest(
        `/documents/${encodeURIComponent(documentId)}/process`,
        {
            method: "POST",
            body: JSON.stringify({ target_language: "en", use_cloud_ocr: true })
        }
    );
}

export function summarizeDocument(documentId, targetLanguage = "en") {
    return apiRequest(`/documents/${encodeURIComponent(documentId)}/summary`, {
        method: "POST",
        body: JSON.stringify({ target_language: targetLanguage })
    });
}

export function analyzeDocument(documentId) {
    return apiRequest(
        `/documents/${encodeURIComponent(documentId)}/analyze`,
        {
            method: "POST"
        }
    );
}

export function simplifyDocument(documentId) {
    return apiRequest(
        `/documents/${encodeURIComponent(documentId)}/simplify`,
        {
            method: "POST"
        }
    );
}

export function translateDocument(documentId, targetLanguage) {
    return apiRequest(
        `/documents/${encodeURIComponent(documentId)}/translate`,
        {
            method: "POST",
            body: JSON.stringify({
                target_language: targetLanguage
            })
        }
    );
}