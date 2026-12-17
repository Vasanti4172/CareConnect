import { apiRequest } from "../config/api.js";

const $ = (id) => document.getElementById(id);

let initialized = false;

function showMessage(message, isError = false) {
    const element = $("worker-access-message");
    if (!element) return;

    element.textContent = message;
    element.classList.toggle("error-text", isError);
}

function renderAccessList(records) {
    const container = $("worker-access-list");
    if (!container) return;

    container.replaceChildren();

    if (!Array.isArray(records) || records.length === 0) {
        container.textContent = "You have not granted access to any healthcare workers.";
        return;
    }

    records.forEach((record) => {
        if (!record.is_active) return;

        const card = document.createElement("div");
        card.className = "access-card";

        const details = document.createElement("div");

        const name = document.createElement("strong");
        name.textContent = record.worker_name || "Healthcare Worker";

        const email = document.createElement("p");
        email.textContent = record.worker_email || "";

        const status = document.createElement("span");
        status.textContent = "Access active";

        details.append(name, email, status);

        const revoke = document.createElement("button");
        revoke.type = "button";
        revoke.textContent = "Revoke Access";

        revoke.addEventListener("click", async () => {
            if (!confirm(`Revoke access for ${record.worker_name || record.worker_email}?`)) {
                return;
            }

            revoke.disabled = true;

            try {
                await apiRequest(
                    `/patient/worker-access/${encodeURIComponent(record.id)}`,
                    { method: "DELETE" }
                );

                showMessage("Healthcare worker access revoked.");
                await loadWorkerAccess();
            } catch (error) {
                showMessage(error.message, true);
                revoke.disabled = false;
            }
        });

        card.append(details, revoke);
        container.appendChild(card);
    });

    if (!container.children.length) {
        container.textContent = "No active healthcare worker access.";
    }
}

async function loadWorkerAccess() {
    const container = $("worker-access-list");

    try {
        const records = await apiRequest("/patient/worker-access");
        renderAccessList(records);
    } catch (error) {
        if (container) {
            container.textContent = "Unable to load worker access details.";
        }
        showMessage(error.message, true);
    }
}

export function initializeWorkerAccess() {
    if (initialized) return;
    initialized = true;

    $("grant-worker-access")?.addEventListener("click", async () => {
        const emailInput = $("worker-email");
        const email = emailInput?.value.trim();

        if (!email) {
            showMessage("Enter the healthcare worker's registered email.", true);
            return;
        }

        const button = $("grant-worker-access");
        button.disabled = true;

        try {
            await apiRequest("/patient/worker-access/grant", {
                method: "POST",
                body: JSON.stringify({ worker_email: email })
            });

            emailInput.value = "";
            showMessage("Access granted successfully.");
            await loadWorkerAccess();

        } catch (error) {
            showMessage(error.message, true);

        } finally {
            button.disabled = false;
        }
    });

    loadWorkerAccess();
}
