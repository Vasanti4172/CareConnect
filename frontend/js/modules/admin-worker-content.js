import { apiRequest } from "../config/api.js";

const $ = (id) => document.getElementById(id);

function addText(parent, tag, value) {
    const node = document.createElement(tag);
    node.textContent = value ?? "";
    parent.appendChild(node);
    return node;
}

async function loadWorkerSubmissions() {
    const list = $("admin-worker-content-list");
    if (!list) return;
    list.replaceChildren();

    try {
        const items = await apiRequest("/admin/health-content?status=pending");
        if (!items.length) {
            addText(list, "p", "There are no pending healthcare-worker submissions.");
            return;
        }

        items.forEach((item) => {
            const card = document.createElement("article");
            card.className = "wa-list-card";
            addText(card, "h3", item.title);
            addText(card, "p", `Submitted by: ${item.submitted_by_name} · ${item.submitted_by_email}`);
            addText(card, "p", `Topic: ${item.category.replaceAll("_", " ")} · Language: ${item.language.toUpperCase()}`);
            addText(card, "p", item.summary);
            addText(card, "p", item.content);

            const source = document.createElement("a");
            source.href = item.source_url;
            source.target = "_blank";
            source.rel = "noopener noreferrer";
            source.textContent = "Open reference source";
            card.appendChild(source);

            const noteLabel = document.createElement("label");
            noteLabel.textContent = "Review note (optional)";
            const note = document.createElement("textarea");
            note.rows = 2;
            note.maxLength = 500;
            noteLabel.appendChild(note);
            card.appendChild(noteLabel);

            const actions = document.createElement("div");
            actions.className = "wa-actions";
            const approve = document.createElement("button");
            approve.type = "button";
            approve.className = "wa-button";
            approve.textContent = "Approve and publish";
            const reject = document.createElement("button");
            reject.type = "button";
            reject.className = "wa-button wa-button-danger";
            reject.textContent = "Reject";

            const review = async (approved) => {
                const action = approved ? "approve and publish" : "reject";
                if (!window.confirm(`Are you sure you want to ${action} this submission?`)) return;
                approve.disabled = true;
                reject.disabled = true;
                try {
                    await apiRequest(`/admin/health-content/${encodeURIComponent(item.id)}/review`, {
                        method: "PATCH",
                        body: JSON.stringify({ approved, reviewer_note: note.value.trim() || null })
                    });
                    await loadWorkerSubmissions();
                } catch (error) {
                    addText(card, "p", error.message || "Unable to update this submission.");
                    approve.disabled = false;
                    reject.disabled = false;
                }
            };

            approve.addEventListener("click", () => review(true));
            reject.addEventListener("click", () => review(false));
            actions.append(approve, reject);
            card.appendChild(actions);
            list.appendChild(card);
        });
    } catch (error) {
        addText(list, "p", error.message || "Unable to load worker submissions.");
    }
}

export function initializeAdminWorkerContent() {
    const list = $("admin-worker-content-list");
    if (!list) return;
    if (list.dataset.initialized !== "true") {
        list.dataset.initialized = "true";
        const refresh = document.createElement("button");
        refresh.type = "button";
        refresh.className = "wa-button wa-button-secondary";
        refresh.textContent = "Refresh submissions";
        refresh.addEventListener("click", loadWorkerSubmissions);
        list.before(refresh);
    }
    loadWorkerSubmissions();
}
