import { apiRequest, getToken } from "../config/api.js";

const $ = (id) => document.getElementById(id);
let workerPollTimer = null;

function append(parent, tag, text, className = "") {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = String(text);
    if (className) node.className = className;
    parent.appendChild(node);
    return node;
}

function getEventLabel(eventType) {
    if (eventType === "medication_alert") return "Medication support request";
    if (eventType === "patient_help_request") return "Patient help request";
    return String(eventType || "Caregiver alert").replaceAll("_", " ");
}

document.addEventListener("careconnect:logout", () => {
    if (workerPollTimer !== null) {
        window.clearInterval(workerPollTimer);
        workerPollTimer = null;
    }
});

export function initializeCaregiverNotifications(role) {
    if (role === "healthcare_worker") {
        const root = $("worker-caregiver-notifications");
        if (!root) return;

        const enable = $("enable-caregiver-browser-notifications");
        if (enable && enable.dataset.bound !== "true") {
            enable.dataset.bound = "true";
            enable.addEventListener("click", async () => {
                const status = $("caregiver-browser-notification-status");
                if (!("Notification" in window)) {
                    status.textContent = "This browser does not support notifications.";
                    return;
                }
                const permission = await Notification.requestPermission();
                status.textContent = permission === "granted"
                    ? "Browser notifications are enabled while CareConnect is open."
                    : "Notification permission was not granted.";
            });
        }

        const notified = new Set();
        const load = async () => {
            if (!getToken()) return;
            try {
                const rows = await apiRequest("/worker/caregiver-alerts");
                root.replaceChildren();
                if (!rows.length) {
                    append(root, "p", "No caregiver alerts yet.", "empty-state");
                    return;
                }

                rows.forEach((alert) => {
                    const card = append(root, "article", undefined, "wa-list-card");
                    append(card, "h3", `${alert.patient_name} · ${getEventLabel(alert.event_type)}`);
                    append(card, "p", alert.message);
                    append(card, "small", new Date(alert.created_at).toLocaleString());

                    if (!alert.is_read) {
                        const button = append(card, "button", "Mark as read", "wa-button wa-button-secondary");
                        button.type = "button";
                        button.addEventListener("click", async () => {
                            button.disabled = true;
                            try {
                                await apiRequest(`/worker/caregiver-alerts/${encodeURIComponent(alert.id)}/read`, {
                                    method: "PATCH"
                                });
                                await load();
                            } catch (error) {
                                button.disabled = false;
                                append(card, "p", error.message || "Unable to update this alert.", "wa-status");
                            }
                        });

                        if (!notified.has(alert.id) && "Notification" in window &&
                            Notification.permission === "granted") {
                            const title = alert.event_type === "medication_alert"
                                ? "Medication support requested"
                                : "CareConnect caregiver alert";
                            new Notification(title, {
                                body: `${alert.patient_name}: ${alert.message}`
                            });
                        }
                        notified.add(alert.id);
                    }
                });
            } catch (error) {
                root.textContent = error.message || "Unable to load caregiver alerts.";
            }
        };

        load();
        if (workerPollTimer === null) {
            workerPollTimer = window.setInterval(() => {
                if (getToken() && document.visibilityState === "visible") load();
            }, 60000);
        }
    }

    if (role === "patient") {
        const button = $("patient-send-caregiver-alert");
        if (button && button.dataset.bound !== "true") {
            button.dataset.bound = "true";
            button.addEventListener("click", async () => {
                button.disabled = true;
                const status = $("patient-caregiver-alert-status");
                try {
                    const result = await apiRequest("/patient/caregiver-alerts", {
                        method: "POST",
                        body: JSON.stringify({
                            event_type: "patient_help_request",
                            message: "I need assistance. Please contact me."
                        })
                    });
                    status.textContent = result.message;
                } catch (error) {
                    status.textContent = error.message || "Unable to send alert.";
                } finally {
                    button.disabled = false;
                }
            });
        }
    }
}
