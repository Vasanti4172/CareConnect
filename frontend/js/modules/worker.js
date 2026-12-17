import { apiRequest } from "../config/api.js";
import { renderWorkerSharedDocuments } from "./worker-shared-documents.js";
import { openWorkerCarePlanForPatient } from "./worker-care-plan.js";

const $ = (id) => document.getElementById(id);

export function initializeWorker() {
    const list = $("worker-patient-list");
    const status = $("worker-status");
    if (!list) return;

    const attachListeners = list.dataset.initialized !== "true";
    list.dataset.initialized = "true";

    const message = (v, error = false) => {
        if (status) {
            status.textContent = v;
            status.classList.toggle("is-error", error);
        }
    };

    const load = async () => {
        list.replaceChildren();
        message("Loading assigned patients who granted access...");
        try {
            const patients = await apiRequest("/worker/patients");
            if (!patients.length) {
                message("No assigned patients have granted profile access.");
                return;
            }
            for (const patient of patients) {
                const card = document.createElement("article");
                card.className = "wa-list-card";

                const heading = document.createElement("h3");
                heading.textContent = patient.full_name;

                const detail = document.createElement("p");
                detail.textContent = `${patient.email} · Preferred language: ${patient.preferred_language}`;

                const date = document.createElement("small");
                date.textContent = `Access shared: ${new Date(patient.access_granted_at).toLocaleDateString()}`;

                const carePlanBtn = document.createElement("button");
                carePlanBtn.type = "button";
                carePlanBtn.className = "wa-button";
                carePlanBtn.textContent = "Consultation & Care Plan";
                carePlanBtn.addEventListener("click", () => {
                    openWorkerCarePlanForPatient(patient.patient_id, patient.full_name);
                    document.querySelector('[data-page="worker-care-plan"]')?.click();
                });

                const docs = document.createElement("div");
                docs.className = "worker-shared-documents";
                const docsHeading = document.createElement("h4");
                docsHeading.textContent = "Documents explicitly shared by this patient";
                docs.append(docsHeading);

                card.append(heading, detail, date, carePlanBtn, docs);
                list.append(card);
                renderWorkerSharedDocuments(patient.patient_id, docs);
            }
            message(`${patients.length} patient(s) have granted access.`);
        } catch (error) {
            message(error.message || "Unable to load assigned patients.", true);
        }
    };

    if (attachListeners) $("worker-refresh")?.addEventListener("click", load);
    load();
}