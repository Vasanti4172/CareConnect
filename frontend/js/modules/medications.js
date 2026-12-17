import {
    getMedicationReminders,
    getMedicationLogs,
    createMedicationReminder,
    updateMedicationReminder,
    deleteMedicationReminder,
    createMedicationLog
} from "../services/medication-service.js";
import { apiRequest } from "../config/api.js";

const $ = (id) => document.getElementById(id);

let reminders = [];
let logsByReminder = {};
let logsLoadedSuccessfully = false;
let reminderCheckInterval = null;
const notifiedOccurrences = new Set();
const MISSED_AFTER_MINUTES = 30;

function showStatus(message, isError = false) {
    const element = $("medication-status");
    if (!element) return;

    element.textContent = message;
    element.className = isError
        ? "status-message error"
        : "status-message";
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
}

function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function displayValue(value) {
    if (value == null) return "";
    if (typeof value === "string" || typeof value === "number") return String(value);
    if (typeof value === "object") return String(value.text || value.value || value.label || "");
    return "";
}
function normalizeTime(value) {
    if (typeof value === "string") return value;
    if (value && typeof value === "object") {
        const candidate = value.time || value.reminder_time || value.value || value.label;
        if (candidate) return String(candidate);
        if (Number.isInteger(value.hour) && Number.isInteger(value.minute))
            return `${String(value.hour).padStart(2,"0")}:${String(value.minute).padStart(2,"0")}`;
    }
    return "";
}
function getTimes(reminder) {
    return (Array.isArray(reminder.reminder_times) ? reminder.reminder_times : [])
        .map(normalizeTime).filter(Boolean);
}

function getReminderState(reminder) {
    const today = getLocalDateString();

    if (!reminder.is_active) return "Inactive";
    if (reminder.start_date > today) return "Upcoming";
    if (reminder.end_date && reminder.end_date < today) return "Completed";

    return "Active";
}

function formatTimezoneOffset(date) {
    const offset = -date.getTimezoneOffset();
    const sign = offset >= 0 ? "+" : "-";
    const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0");
    const minutes = String(Math.abs(offset) % 60).padStart(2, "0");

    return `${sign}${hours}:${minutes}`;
}

/*
 * Creates the scheduled occurrence in the browser's local timezone.
 * The explicit offset is sent to the backend so the patient's selected
 * local date and scheduled time can be validated correctly.
 */
function getScheduledOccurrence(dateString, timeString) {
    const [year, month, day] = dateString.split("-").map(Number);
    const [hours, minutes] = timeString.split(":").map(Number);

    const localDate = new Date(year, month - 1, day, hours, minutes, 0, 0);

    const datePart = `${dateString}T${timeString}:00`;
    return {
        date: localDate,
        iso: `${datePart}${formatTimezoneOffset(localDate)}`
    };
}

function isWithinReminderDates(reminder, selectedDate) {
    if (selectedDate < reminder.start_date) return false;
    if (reminder.end_date && selectedDate > reminder.end_date) return false;

    return true;
}

function findLogForOccurrence(reminderId, occurrenceDate) {
    const logs = logsByReminder[reminderId] || [];
    const targetTime = occurrenceDate.getTime();

    return logs.find((log) => {
        const loggedTime = new Date(log.scheduled_for).getTime();
        return Number.isFinite(loggedTime) && loggedTime === targetTime;
    });
}

function renderDose(reminder, time, selectedDate) {
    const occurrence = getScheduledOccurrence(selectedDate, time);
    const existingLog = findLogForOccurrence(reminder.id, occurrence.date);
    const dose = createElement("article", "medication-dose");

    const heading = createElement("div", "medication-dose-heading");
    heading.append(
        createElement("h4", "", displayValue(reminder.medicine_name)),
        createElement("span", "medication-dose-time", time)
    );
    dose.appendChild(heading);

    if (reminder.instructions) {
        dose.appendChild(
            createElement("p", "", `Instructions: ${displayValue(reminder.instructions)}`)
        );
    }

    if (existingLog) {
        const statusText = existingLog.status === "taken"
            ? "Taken"
            : existingLog.status === "skipped"
                ? "Skipped"
                : "Missed";
        dose.appendChild(
            createElement(
                "p",
                `medication-dose-status ${existingLog.status}`,
                `Recorded status: ${statusText}`
            )
        );
        return dose;
    }

    const now = Date.now();
    const isFuture = occurrence.date.getTime() > now;
    const minutesLate = Math.floor((now - occurrence.date.getTime()) / 60000);
    const isMissedWindow = !isFuture && minutesLate >= MISSED_AFTER_MINUTES;
    const canRecord = reminder.is_active &&
        isWithinReminderDates(reminder, selectedDate) &&
        !isFuture;

    const actions = createElement("div", "medication-dose-actions");
    const buttons = [];
    const addAction = (label, status, className) => {
        const button = createElement("button", className, label);
        button.type = "button";
        button.disabled = !canRecord || (status === "missed" && !isMissedWindow);
        button.addEventListener("click", () => {
            recordStatus(reminder, time, selectedDate, status, buttons);
        });
        buttons.push(button);
        actions.appendChild(button);
    };

    addAction("Mark Taken", "taken", "secondary-button medication-action-taken");
    addAction("Mark Skipped", "skipped", "secondary-button medication-action-skipped");
    if (isMissedWindow) {
        addAction("Mark Missed", "missed", "secondary-button medication-action-missed");
    }

    dose.appendChild(actions);

    if (isFuture) {
        dose.appendChild(
            createElement("p", "field-help", "Status can be recorded after the scheduled time.")
        );
    } else if (!reminder.is_active) {
        dose.appendChild(
            createElement("p", "field-help", "This schedule is inactive.")
        );
    } else if (isMissedWindow) {
        dose.appendChild(
            createElement("p", "field-help", "This dose is overdue and has no recorded status. Confirm whether it was missed; CareConnect does not mark it missed automatically.")
        );
    } else {
        dose.appendChild(
            createElement("p", "field-help", "A scheduled dose is due. Record its status after taking or skipping it.")
        );
    }

    return dose;
}

function renderReminders() {
    const container = $("medication-list");
    const selectedDate = $("medication-date")?.value || getLocalDateString();

    container.replaceChildren();

    if (!reminders.length) {
        container.appendChild(
            createElement("p", "empty-state", "No medication schedules added yet.")
        );
        return;
    }

    reminders.forEach((reminder) => {
        const card = createElement("article", "knowledge-card");

        card.appendChild(createElement("h3", "", displayValue(reminder.medicine_name)));

        card.appendChild(
            createElement("p", "medication-state", `Status: ${getReminderState(reminder)}`)
        );

        card.appendChild(
            createElement(
                "p",
                "",
                `Reminder times: ${getTimes(reminder).join(", ")}`
            )
        );

        card.appendChild(
            createElement(
                "p",
                "",
                `From ${reminder.start_date} to ${reminder.end_date || "Not specified"}`
            )
        );

        if (reminder.instructions) {
            card.appendChild(
                createElement("p", "", `Instructions: ${displayValue(reminder.instructions)}`)
            );
        }

        const actions = createElement("div", "action-row");

        const editButton = createElement("button", "secondary-button", "Edit");
        editButton.type = "button";
        editButton.addEventListener("click", () => editReminder(reminder));

        const deleteButton = createElement("button", "text-button", "Delete");
        deleteButton.type = "button";
        deleteButton.addEventListener("click", () => removeReminder(reminder.id));

        actions.append(editButton, deleteButton);
        card.appendChild(actions);

        card.appendChild(createElement("h4", "", `Scheduled doses — ${selectedDate}`));

        if (!isWithinReminderDates(reminder, selectedDate)) {
            card.appendChild(
                createElement(
                    "p",
                    "empty-state",
                    "This date is outside the medication schedule."
                )
            );
        } else if (!reminder.is_active) {
            card.appendChild(
                createElement(
                    "p",
                    "empty-state",
                    "This medication schedule is inactive."
                )
            );
        } else {
            getTimes(reminder)
                .slice()
                .sort()
                .forEach((time) => {
                    card.appendChild(renderDose(reminder, time, selectedDate));
                });
        }

        container.appendChild(card);
    });
}

function renderMedicationHistory() {
    const container = $("medication-history");
    if (!container) return;

    container.replaceChildren();

    const allLogs = [];

    reminders.forEach((reminder) => {
        (logsByReminder[reminder.id] || []).forEach((log) => {
            allLogs.push({ ...log, medicine_name: displayValue(reminder.medicine_name) });
        });
    });

    allLogs.sort(
        (a, b) => new Date(b.scheduled_for) - new Date(a.scheduled_for)
    );

    if (!allLogs.length) {
        container.appendChild(
            createElement("p", "empty-state", "No medication activity has been recorded yet.")
        );
        return;
    }

    allLogs.forEach((log) => {
        const item = createElement("article", "medication-history-item");
        const scheduledDate = new Date(log.scheduled_for);

        item.appendChild(createElement("h3", "", displayValue(log.medicine_name)));
        item.appendChild(
            createElement("p", "", `Scheduled: ${scheduledDate.toLocaleString()}`)
        );

        const status = log.status.charAt(0).toUpperCase() + log.status.slice(1);
        item.appendChild(
            createElement(
                "p",
                `medication-dose-status ${log.status}`,
                `Status: ${status}`
            )
        );

        if (log.note) {
            item.appendChild(createElement("p", "", `Note: ${log.note}`));
        }

        container.appendChild(item);
    });
}

async function loadMedicationLogs() {
    logsByReminder = {};

    const results = await Promise.allSettled(
        reminders.map(async (reminder) => {
            const logs = await getMedicationLogs(reminder.id);
            return { id: reminder.id, logs };
        })
    );

    let failed = false;

    results.forEach((result) => {
        if (result.status === "fulfilled") {
            logsByReminder[result.value.id] = result.value.logs || [];
        } else {
            failed = true;
        }
    });

    logsLoadedSuccessfully = !failed;
    renderReminders();
    renderMedicationHistory();
    if (!failed) checkDueReminders();

    if (failed) {
        showStatus("Some medication history could not be loaded. Please refresh.", true);
    }
}

async function loadReminders() {
    const container = $("medication-list");
    container.textContent = "Loading medication schedules...";

    try {
        reminders = await getMedicationReminders();
        await loadMedicationLogs();
    } catch (error) {
        reminders = [];
        logsByReminder = {};
        logsLoadedSuccessfully = false;
        renderMedicationHistory();
        container.textContent =
            error.message || "Unable to load medication schedules.";
    }
}

function resetForm() {
    $("medication-form").reset();
    $("medication-form").dataset.editingId = "";
}

async function handleFormSubmit(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const times = $("medicine-times").value
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);

    const data = {
        medicine_name: $("medicine-name").value.trim(),
        instructions: $("medicine-instructions").value.trim() || null,
        reminder_times: times,
        start_date: $("medicine-start-date").value,
        end_date: $("medicine-end-date").value || null
    };

    try {
        const editingId = form.dataset.editingId;

        if (editingId) {
            await updateMedicationReminder(editingId, data);
            showStatus("Medication schedule updated.");
        } else {
            await createMedicationReminder(data);
            showStatus("Medication schedule saved.");
        }

        resetForm();
        await loadReminders();
    } catch (error) {
        showStatus(error.message || "Unable to save the schedule.", true);
    }
}

function editReminder(reminder) {
    $("medicine-name").value = displayValue(reminder.medicine_name);
    $("medicine-instructions").value = displayValue(reminder.instructions);
    $("medicine-times").value = getTimes(reminder).join(", ");
    $("medicine-start-date").value = reminder.start_date;
    $("medicine-end-date").value = reminder.end_date || "";

    $("medication-form").dataset.editingId = reminder.id;
    $("medicine-name").focus();

    showStatus("Edit the schedule and select Save schedule.");
}

async function removeReminder(id) {
    if (!window.confirm("Delete this medication schedule and its reminder history?")) {
        return;
    }

    try {
        await deleteMedicationReminder(id);
        showStatus("Medication schedule deleted.");
        await loadReminders();
    } catch (error) {
        showStatus(error.message || "Unable to delete the schedule.", true);
    }
}

async function recordStatus(reminder, time, selectedDate, status, buttons) {
    const occurrence = getScheduledOccurrence(selectedDate, time);

    if (occurrence.date.getTime() > Date.now()) {
        showStatus("You can record this dose after its scheduled time.", true);
        return;
    }

    if (status === "missed" && Date.now() - occurrence.date.getTime() < MISSED_AFTER_MINUTES * 60000) {
        showStatus("A dose can be marked missed after it is at least 30 minutes overdue.", true);
        return;
    }

    buttons.forEach((button) => { button.disabled = true; });

    try {
        await createMedicationLog(reminder.id, {
            scheduled_for: occurrence.iso,
            status
        });

        showStatus(`Medication dose marked ${status}.`);
        await loadReminders();
    } catch (error) {
        buttons.forEach((button) => { button.disabled = false; });
        showStatus(error.message || "Unable to record medication status.", true);
    }
}

function updateNotificationStatus(message) {
    const node = $("medication-notification-status");
    if (node) node.textContent = message;
}

async function enableMedicationNotifications() {
    if (!("Notification" in window)) {
        updateNotificationStatus("This browser does not support device notifications. You can still view reminders while CareConnect is open.");
        return;
    }

    try {
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
            updateNotificationStatus("Device notifications are enabled. Reminders appear while CareConnect is open.");
            checkDueReminders();
        } else {
            updateNotificationStatus("Notification permission was not granted. Your schedules remain available in CareConnect.");
        }
    } catch {
        updateNotificationStatus("Unable to enable notifications in this browser.");
    }
}

function checkDueReminders() {
    if (!logsLoadedSuccessfully) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const now = new Date();
    const today = getLocalDateString(now);

    reminders.forEach((reminder) => {
        if (!reminder.is_active || !isWithinReminderDates(reminder, today)) return;

        getTimes(reminder).forEach((time) => {
            const occurrence = getScheduledOccurrence(today, time);
            const elapsed = now.getTime() - occurrence.date.getTime();
            if (elapsed < 0 || elapsed > 2 * 60 * 1000) return;
            if (findLogForOccurrence(reminder.id, occurrence.date)) return;

            const key = `${reminder.id}:${occurrence.date.toISOString()}`;
            if (notifiedOccurrences.has(key)) return;
            notifiedOccurrences.add(key);

            try {
                new Notification("CareConnect medication reminder", {
                    body: "A scheduled dose is due. Open CareConnect to view the details and record its status."
                });
            } catch {
                // The in-app schedule remains available if the browser blocks notifications.
            }
        });
    });
}

export function initializeMedications() {
    const form = $("medication-form");
    if (!form) return;

    if (form.dataset.initialized !== "true") {
        form.dataset.initialized = "true";
        form.addEventListener("submit", handleFormSubmit);

        const dateInput = $("medication-date");
        if (dateInput) {
            dateInput.value = getLocalDateString();
            dateInput.addEventListener("change", renderReminders);
        }

        $("refresh-medications")?.addEventListener("click", loadReminders);
        $("enable-medication-notifications")?.addEventListener("click", enableMedicationNotifications);

        const caregiverButton = $("medication-caregiver-alert-button");
        caregiverButton?.addEventListener("click", async () => {
            const status = $("medication-caregiver-alert-status");
            caregiverButton.disabled = true;
            if (status) status.textContent = "Sending a medication support alert...";
            try {
                const result = await apiRequest("/patient/caregiver-alerts", {
                    method: "POST",
                    body: JSON.stringify({
                        event_type: "medication_alert",
                        message: "I need help understanding or following my medication schedule. Please contact me."
                    })
                });
                if (status) status.textContent = result.message || "Medication alert sent.";
            } catch (error) {
                if (status) status.textContent = error.message || "Unable to send a medication alert.";
            } finally {
                caregiverButton.disabled = false;
            }
        });
    }

    if ("Notification" in window && Notification.permission === "granted") {
        updateNotificationStatus("Device notifications are enabled. Reminders appear while CareConnect is open.");
    }

    if (reminderCheckInterval === null) {
        reminderCheckInterval = window.setInterval(checkDueReminders, 30000);
    }

    loadReminders();
}

document.addEventListener("careconnect:logout", () => {
    reminders = [];
    logsByReminder = {};
    logsLoadedSuccessfully = false;
    notifiedOccurrences.clear();
    if (reminderCheckInterval !== null) {
        window.clearInterval(reminderCheckInterval);
        reminderCheckInterval = null;
    }
});