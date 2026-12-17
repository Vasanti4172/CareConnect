import { apiRequest } from "../config/api.js";

export function getHealthEducation(category = "all", language = "en") {
    const params = new URLSearchParams({ language });

    if (category && category !== "all") {
        params.set("category", category);
    }

    return apiRequest(`/health-education?${params.toString()}`);
}

export function getRecommendations(topics, language = "en") {
    return apiRequest("/recommendations", {
        method: "POST",
        body: JSON.stringify({ topics, language })
    });
}