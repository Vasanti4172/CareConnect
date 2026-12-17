import { apiRequest } from "../config/api.js";

const $ = (id) => document.getElementById(id);

function addText(parent, tag, value, className = "") {
    const node = document.createElement(tag);
    node.textContent = value ?? "";
    if (className) node.className = className;
    parent.appendChild(node);
    return node;
}

function showStatus(message, isError = false) {
    const node = $("worker-content-status");
    if (!node) return;
    node.textContent = message;
    node.classList.toggle("is-error", isError);
}

async function loadMySubmissions() {
    const list = $("worker-content-list");
    if (!list) return;
    list.replaceChildren();

    try {
        const items = await apiRequest("/worker/health-content");
        if (!items.length) {
            addText(list, "p", "You have not submitted any health education content yet.");
            return;
        }

        items.forEach((item) => {
            const card = document.createElement("article");
            card.className = "wa-list-card";
            addText(card, "h3", item.title);
            addText(card, "p", `Topic: ${item.category.replaceAll("_", " ")} · Language: ${item.language.toUpperCase()}`);
            addText(card, "p", `Status: ${item.status}${item.is_published ? " · Published" : ""}`);
            addText(card, "p", item.summary);
            if (item.reviewer_note) addText(card, "p", `Admin note: ${item.reviewer_note}`);
            const source = document.createElement("a");
            source.href = item.source_url;
            source.target = "_blank";
            source.rel = "noopener noreferrer";
            source.textContent = "Open submitted reference";
            card.appendChild(source);
            list.appendChild(card);
        });
    } catch (error) {
        addText(list, "p", error.message || "Unable to load your submissions.");
    }
}

export function initializeWorkerContent() {
    const form = $("worker-content-form");
    if (!form) return;

    if (form.dataset.initialized !== "true") {
        form.dataset.initialized = "true";
        $("worker-content-refresh")?.addEventListener("click", loadMySubmissions);
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!form.reportValidity()) return;

            const button = form.querySelector('button[type="submit"]');
            if (button) button.disabled = true;
            showStatus("Submitting content for administrator review...");

            const payload = {
                title: $("worker-content-title").value.trim(),
                category: $("worker-content-category").value,
                language: $("worker-content-language").value,
                summary: $("worker-content-summary").value.trim(),
                content: $("worker-content-body").value.trim(),
                source_url: $("worker-content-source").value.trim()
            };

            try {
                await apiRequest("/worker/health-content", {
                    method: "POST",
                    body: JSON.stringify(payload)
                });
                form.reset();
                showStatus("Submitted successfully. Patients will not see this content unless an administrator approves and publishes it.");
                await loadMySubmissions();
            } catch (error) {
                showStatus(error.message || "Unable to submit content.", true);
            } finally {
                if (button) button.disabled = false;
            }
        });
    }

    loadMySubmissions();
}
