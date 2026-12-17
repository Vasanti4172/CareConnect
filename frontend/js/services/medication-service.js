import { apiRequest } from "../config/api.js";

function displayValue(value) {
    if (value === null || value === undefined) return "";
    if (typeof value === "string" || typeof value === "number") {
        return String(value);
    }

    if (Array.isArray(value)) {
        return value.map(displayValue).filter(Boolean).join(", ");
    }

    if (typeof value === "object") {
        const readable = value.text
            ?? value.label
            ?? value.name
            ?? value.value
            ?? value.content
            ?? value.instructions;

        return readable === undefined ? "" : displayValue(readable);
    }

    return "";
}

function normalizeReminderTime(value) {
    if (typeof value === "string") return value.trim();

    if (value && typeof value === "object") {
        let candidate = value.time
            ?? value.reminder_time
            ?? value.value
            ?? value.label;

        if (candidate === undefined && value.hour !== undefined && value.minute !== undefined) {
            candidate = `${String(value.hour).padStart(2, "0")}:${String(value.minute).padStart(2, "0")}`;
        }

        return candidate === undefined ? "" : String(candidate).trim();
    }

    return "";
}

function normalizeReminder(reminder) {
    if (!reminder || typeof reminder !== "object") return null;

    const rawTimes = Array.isArray(reminder.reminder_times)
        ? reminder.reminder_times
        : reminder.reminder_times && typeof reminder.reminder_times === "object"
            ? Object.values(reminder.reminder_times)
            : [];

    const reminderTimes = rawTimes
        .map(normalizeReminderTime)
        .filter((time) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time));

    return {
        ...reminder,
        medicine_name: displayValue(reminder.medicine_name) || "Medication",
        instructions: displayValue(reminder.instructions) || null,
        reminder_times: reminderTimes
    };
}

export async function getMedicationReminders() {
    const result = await apiRequest("/medications");

    if (!Array.isArray(result)) {
        throw new Error("Medication service returned an unexpected response. Please refresh and try again.");
    }

    return result.map(normalizeReminder).filter(Boolean);
}

export function createMedicationReminder(data) {
    return apiRequest("/medications", {
        method: "POST",
        body: JSON.stringify(data)
    });
}

export function updateMedicationReminder(id, data) {
    return apiRequest(`/medications/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(data)
    });
}

export function deleteMedicationReminder(id) {
    return apiRequest(`/medications/${encodeURIComponent(id)}`, {
        method: "DELETE"
    });
}

export function createMedicationLog(id, data) {
    return apiRequest(`/medications/${encodeURIComponent(id)}/logs`, {
        method: "POST",
        body: JSON.stringify(data)
    });
}

export function getMedicationLogs(id) {
    return apiRequest(`/medications/${encodeURIComponent(id)}/logs`);
}
