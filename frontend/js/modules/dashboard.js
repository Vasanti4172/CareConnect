
import { getMedicationReminders } from "../services/medication-service.js";

const $ = (id) => document.getElementById(id);

function getLocalDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
}

function renderMedicationOverview(reminders) {
    const container = $("dashboard-medication-overview");
    if (!container) return;

    container.replaceChildren();

    const today = getLocalDateString();

    const todaysReminders = reminders.filter((reminder) => {
        if (reminder.is_active === false) return false;
        if (reminder.start_date > today) return false;
        if (reminder.end_date && reminder.end_date < today) return false;

        return true;
    });

    if (!todaysReminders.length) {
        const empty = createElement(
            "p",
            "empty-state",
            "No active medication schedules for today."
        );

        const action = createElement(
            "button",
            "secondary-button",
            "Add medication schedule"
        );

        action.type = "button";
        action.addEventListener("click", () => {
            document.querySelector('[data-page="medications"]')?.click();
        });

        container.append(empty, action);
        return;
    }

    todaysReminders.forEach((reminder) => {
        const card = createElement("article", "dashboard-medication-card");

        const details = createElement("div", "dashboard-medication-details");
        details.appendChild(
            createElement("h3", "", reminder.medicine_name || "Medication")
        );

        if (reminder.instructions) {
            details.appendChild(
                createElement("p", "", reminder.instructions)
            );
        }

        const times = Array.isArray(reminder.reminder_times)
            ? [...reminder.reminder_times].sort()
            : [];

        const timeList = createElement("div", "dashboard-medication-times");

        times.forEach((time) => {
            timeList.appendChild(
                createElement("span", "medication-time-chip", time)
            );
        });

        card.append(
            details,
            timeList
        );

        container.appendChild(card);
    });
}

async function loadDashboardMedications() {
    const container = $("dashboard-medication-overview");
    if (!container) return;

    container.textContent = "Loading today's medication schedules...";

    try {
        const reminders = await getMedicationReminders();
        renderMedicationOverview(
            Array.isArray(reminders) ? reminders : []
        );
    } catch (error) {
        container.replaceChildren();

        container.appendChild(
            createElement(
                "p",
                "empty-state",
                error.message || "Unable to load medication schedules."
            )
        );

        const action = createElement(
            "button",
            "secondary-button",
            "Open medication reminders"
        );

        action.type = "button";
        action.addEventListener("click", () => {
            document.querySelector('[data-page="medications"]')?.click();
        });

        container.appendChild(action);
    }
}

export function initializeDashboard() {
    const container = $("dashboard-medication-overview");

    if (!container || container.dataset.initialized === "true") return;

    container.dataset.initialized = "true";

    document.addEventListener(
        "careconnect:dashboard-open",
        loadDashboardMedications
    );

    loadDashboardMedications();
}
