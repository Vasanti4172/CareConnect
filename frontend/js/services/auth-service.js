
import {
    apiRequest,
    saveToken,
    clearToken
} from "../config/api.js";

export async function registerUser(userData) {
    return await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify(userData)
    });
}

export async function loginUser(credentials) {
    const result = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify(credentials)
    });

    if (!result.access_token) {
        throw new Error("Login response did not contain an access token.");
    }

    saveToken(result.access_token);

    return result.user;
}

export async function getCurrentUser() {
    return await apiRequest("/auth/me", {
        method: "GET"
    });
}

export function logoutUser() {
    clearToken();
}
