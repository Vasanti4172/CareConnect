import { apiRequest } from "../config/api.js";

const $ = (id) => document.getElementById(id);

function add(parent, tag, value, className = "") {
    const node = document.createElement(tag);
    if (value !== undefined && value !== null) node.textContent = String(value);
    if (className) node.className = className;
    parent.appendChild(node);
    return node;
}

function addMapFallback(container, latitude, longitude) {
    const link = add(container, "a", "Open nearby hospitals in Google Maps", "secondary-button");
    link.href = `https://www.google.com/maps/search/hospitals+near+${latitude},${longitude}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
}

function renderFacilities(box, data, latitude, longitude) {
    box.replaceChildren();

    if (!Array.isArray(data.facilities) || data.facilities.length === 0) {
        add(box, "p", "No mapped facilities were found in this area. Try a larger map search or contact local health services.", "empty-state");
        addMapFallback(box, latitude, longitude);
        return;
    }

    data.facilities.forEach((facility) => {
        const card = add(box, "article", undefined, "facility-card");
        add(card, "h3", facility.name);
        add(card, "p", `${facility.type} · ${facility.distance_km} km away`);
        add(card, "p", facility.address || "Address not listed");

        const actions = add(card, "div", undefined, "facility-card-actions");
        if (facility.phone) {
            const call = add(actions, "a", `Call ${facility.phone}`, "secondary-button");
            call.href = `tel:${String(facility.phone).replace(/[^+0-9]/g, "")}`;
        }
        const map = add(actions, "a", "View map", "text-button");
        map.href = facility.map_url;
        map.target = "_blank";
        map.rel = "noopener noreferrer";

        const directions = add(actions, "a", "Directions", "text-button");
        directions.href = facility.directions_url;
        directions.target = "_blank";
        directions.rel = "noopener noreferrer";
    });

    add(box, "p", data.notice, "field-help");
}

export function initializeFacilities() {
    const button = $("nearby-facilities-button");
    if (!button || button.dataset.bound === "true") return;
    button.dataset.bound = "true";

    button.addEventListener("click", () => {
        const box = $("nearby-facilities-results");
        const status = $("nearby-facilities-status");
        if (!box || !status) return;

        box.replaceChildren();
        status.textContent = "Allow location access to find nearby mapped facilities.";

        if (!navigator.geolocation) {
            status.textContent = "Location is not supported by this browser. Open your map app to search nearby hospitals.";
            return;
        }

        button.disabled = true;
        navigator.geolocation.getCurrentPosition(async (position) => {
            const { latitude, longitude } = position.coords;
            status.textContent = "Searching nearby hospitals and clinics...";
            try {
                const data = await apiRequest(
                    `/facilities/nearby?lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}&radius=10000`
                );
                status.textContent = data.is_cached_fallback
                    ? `${data.count} recently cached facilities found within 10 km.`
                    : `${data.count} mapped facilities found within 10 km. Source: ${data.source}.`;
                renderFacilities(box, data, latitude, longitude);
            } catch (error) {
                status.textContent = error.message || "Nearby facility lookup is unavailable.";
                addMapFallback(box, latitude, longitude);
            } finally {
                button.disabled = false;
            }
        }, (error) => {
            status.textContent = error.code === 1
                ? "Location permission was denied. Enable location access and try again."
                : "Could not get your location. Check device location settings.";
            button.disabled = false;
        }, {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 300000
        });
    });
}
