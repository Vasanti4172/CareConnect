import { getMedicationReminders } from "../services/medication-service.js";
import { apiRequest } from "../config/api.js";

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

function renderPatientConsultations(records) {
    const container = $("dashboard-consultations-list");
    if (!container) return;

    container.replaceChildren();

    if (!Array.isArray(records) || !records.length) {
        container.appendChild(
            createElement(
                "p",
                "empty-state",
                "No consultation or care plan summaries have been shared with your account yet."
            )
        );
        return;
    }

    records.forEach((record) => {
        const card = createElement("article", "content-card");
        card.appendChild(
            createElement(
                "h3",
                "",
                `Consultation with ${record.worker_name} (${new Date(record.created_at).toLocaleDateString()})`
            )
        );

        const addLine = (label, text) => {
            if (!text) return;
            const p = document.createElement("p");
            const strong = document.createElement("strong");
            strong.textContent = `${label}: `;
            p.append(strong, document.createTextNode(text));
            card.appendChild(p);
        };

        addLine("Reported symptoms", record.reported_symptoms);
        addLine("Report explanation", record.report_explanation);
        addLine("Medication instructions (demo)", record.medication_instructions);
        addLine("Care notes", record.care_notes);
        if (record.follow_up_date) {
            addLine("Follow-up date", record.follow_up_date);
        }
        card.appendChild(
            createElement(
                "p",
                "field-help",
                record.disclaimer || "Demo record only; not a valid medical prescription."
            )
        );
        container.appendChild(card);
    });
}

async function loadDashboardConsultations() {
    const container = $("dashboard-consultations-list");
    if (!container) return;

    try {
        const records = await apiRequest("/consultations/my-records");
        renderPatientConsultations(Array.isArray(records) ? records : []);
    } catch (error) {
        container.replaceChildren();
        container.appendChild(
            createElement(
                "p",
                "empty-state",
                error.message || "Unable to load care summaries."
            )
        );
    }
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

    await loadDashboardConsultations();
}

export function initializeDashboard() {
    const container = $("dashboard-medication-overview");

    if (!container || container.dataset.initialized === "true") return;

    container.dataset.initialized = "true";

    document.addEventListener("careconnect:dashboard-open", () => {
        loadDashboardMedications();
    });

    loadDashboardMedications();
}