import { apiRequest } from "../config/api.js";

export function getEmergencyInformation(language = "en") {
    const params = new URLSearchParams({ language });
    return apiRequest(`/emergency?${params.toString()}`);
}