
const configuredApiBase = typeof window !== "undefined"
    ? String(window.CARECONNECT_API_BASE_URL || "").trim()
    : "";
const localDevelopmentHost = typeof window !== "undefined" &&
    ["localhost", "127.0.0.1"].includes(window.location.hostname);
const staticDevelopmentServer = typeof window !== "undefined" &&
    ["5500", "5501"].includes(window.location.port);

// Local development keeps the separate FastAPI port. Deployed same-origin
// installations use /api/v1; deployments with a separate API host can set
// window.CARECONNECT_API_BASE_URL before app.js loads.
export const API_BASE_URL = (
    configuredApiBase ||
    (localDevelopmentHost
        ? "http://127.0.0.1:8000/api/v1"
        : staticDevelopmentServer
            ? `${window.location.protocol}//${window.location.hostname}:8000/api/v1`
            : `${window.location.origin}/api/v1`)
).replace(/\/+$/, "");

const TOKEN_KEY = "careconnect_access_token";

export function getToken() {
    return sessionStorage.getItem(TOKEN_KEY);
}

export function saveToken(token) {
    sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
    sessionStorage.removeItem(TOKEN_KEY);
}

function formatApiError(detail) {
    if (typeof detail === "string") return detail;

    if (Array.isArray(detail)) {
        return detail.map((item) => {
            if (typeof item === "string") return item;

            const location = Array.isArray(item.loc)
                ? item.loc.join(" → ")
                : "";

            return [location, item.msg || item.message]
                .filter(Boolean)
                .join(": ") || JSON.stringify(item);
        }).join("\n");
    }

    if (detail && typeof detail === "object") {
        return detail.message || detail.msg || JSON.stringify(detail);
    }

    return "An unexpected API error occurred.";
}
export async function apiRequest(endpoint, options = {}) {
    const token = getToken();

    const headers = new Headers(options.headers || {});

    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    // Do not manually set Content-Type for FormData.
    // The browser must add its multipart boundary.
    if (!(options.body instanceof FormData) && options.body !== undefined) {
        headers.set("Content-Type", "application/json");
    }

    let response;

    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers
        });
    } catch (error) {
        throw new Error(
            "Cannot connect to CareConnect server. Please check whether the backend is running."
        );
    }

    const contentType = response.headers.get("content-type") || "";
    let result;

    if (contentType.includes("application/json")) {
        result = await response.json();
    } else {
        result = await response.text();
    }

    if (!response.ok) {
        const detail =
            typeof result === "object" && result !== null
                ? result.detail || result.message
                : result;

        throw new Error(
    formatApiError(detail) ||
    `Request failed with status ${response.status}.`
);
    }

    return result;
}
