const CACHE_VERSION = "careconnect-shell-v4";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const EMERGENCY_CACHE = `${CACHE_VERSION}-emergency`;
const SHELL_FILES = [
    "./",
    "./index.html",
    "./manifest.webmanifest",
    "./css/styles.css?v=7",
    "./css/worker-admin.css?v=7",
    "./css/care-team-patch.css?v=7",
    "./css/final-integration-patch.css?v=7",
    "./css/mandatory-release-features.css",
    "./css/auth-layout-polish.css?v=2",
    "./css/release-polish.css?v=1",
    "./js/config/api.js",
    "./js/core/app.js?v=7",
    "./js/modules/admin-worker-content.js",
    "./js/modules/facilities.js",
    "./js/modules/caregiver-notifications.js",
    "./js/modules/admin.js",
    "./js/modules/auth.js",
    "./js/modules/care-team-admin.js",
    "./js/modules/care-team-patient.js",
    "./js/modules/chatbot.js",
    "./js/modules/dashboard.js",
    "./js/modules/document-processing.js",
    "./js/modules/documents.js",
    "./js/modules/emergency.js",
    "./js/modules/health-education.js",
    "./js/modules/health-knowledge.js",
    "./js/modules/medications.js",
    "./js/modules/recommendations.js",
    "./js/modules/worker-access.js",
    "./js/modules/worker-content.js",
    "./js/modules/worker-shared-documents.js",
    "./js/modules/worker.js",
    "./js/services/auth-service.js",
    "./js/services/chatbot-service.js",
    "./js/services/document-service.js",
    "./js/services/emergency-service.js",
    "./js/services/health-service.js",
    "./js/services/languageService.js",
    "./js/services/medication-service.js",
    "./js/services/recommendation-service.js",
    "./js/services/ui-language.js",
    "./assets/icons/icon-192.png",
    "./assets/icons/icon-512.png",
    "./assets/icons/icon-maskable-512.png"
];

const OFFLINE_EMERGENCY = {
    country: "India",
    language: "en",
    primary_emergency_number: {
        number: "112",
        name: "Emergency Response Support System",
        description: "Call 112 for immediate emergency assistance in India.",
        availability_note: "If possible, explain your location and follow the call handler's instructions."
    },
    additional_contacts: [],
    emergency_steps: [],
    safety_notice: "Offline emergency fallback: call 112 for immediate danger. This short fallback does not replace professional emergency instructions.",
    translation_review_status: "english_fallback_not_translated",
    sources: []
};

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then((cache) => cache.addAll(SHELL_FILES))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((key) => key.startsWith("careconnect-") &&
                    ![SHELL_CACHE, EMERGENCY_CACHE].includes(key))
                    .map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET") return;

    const url = new URL(request.url);
    const isEmergencyApi = url.pathname.endsWith("/api/v1/emergency");

    if (isEmergencyApi) {
        event.respondWith((async () => {
            const cache = await caches.open(EMERGENCY_CACHE);
            const cacheKey = request;
            try {
                const response = await fetch(request);
                if (response && response.ok) {
                    await cache.put(cacheKey, response.clone());
                    return response;
                }
                const cached = await cache.match(cacheKey);
                return cached || response;
            } catch {
                const cached = await cache.match(cacheKey);
                if (cached) return cached;
                const language = url.searchParams.get("language") || "en";
                return new Response(JSON.stringify({ ...OFFLINE_EMERGENCY, language }), {
                    status: 200,
                    headers: { "Content-Type": "application/json; charset=utf-8" }
                });
            }
        })());
        return;
    }

    // Never cache authenticated or user-specific API responses, even when the API
    // is reverse-proxied onto the same origin as the PWA.
    if (/\/api\/v1\//.test(url.pathname) || url.pathname.endsWith("/api/v1")) {
        event.respondWith(fetch(request));
        return;
    }

    // Cache only same-origin app-shell assets.
    if (url.origin !== self.location.origin) return;

    event.respondWith((async () => {
        const cache = await caches.open(SHELL_CACHE);
        const cached = await cache.match(request);
        if (cached) return cached;

        try {
            const response = await fetch(request);
            if (response && response.ok && response.type === "basic") {
                await cache.put(request, response.clone());
            }
            return response;
        } catch {
            if (request.mode === "navigate") {
                return (await cache.match("./index.html")) || Response.error();
            }
            return Response.error();
        }
    })());
});
