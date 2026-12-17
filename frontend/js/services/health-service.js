import { apiRequest } from "../config/api.js";

function buildQueryString(values) {
    const params = new URLSearchParams();

    Object.entries(values).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            params.set(key, value);
        }
    });

    return params.toString();
}

export function getSymptoms(language = "en", topic = "") {
    const query = buildQueryString({
        language,
        topic: topic === "all" ? "" : topic
    });

    return apiRequest(`/symptoms?${query}`);
}

export function getHealthGuidance(language = "en") {
    const query = buildQueryString({ language });

    return apiRequest(`/health-guidance?${query}`);
}

export function searchFAQs(query, language = "en") {
    const params = buildQueryString({
        query: query.trim(),
        language
    });

    return apiRequest(`/knowledge/faqs?${params}`);
}