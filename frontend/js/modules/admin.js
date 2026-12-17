import { apiRequest } from "../config/api.js";

const $ = (id) => document.getElementById(id);

export function initializeAdmin() {
    const usersRoot = $("admin-user-list");
    const pendingRoot = $("admin-pending-workers");
    const knowledgeRoot = $("admin-knowledge-list");
    const kindSelect = $("admin-knowledge-kind");
    const createForm = $("admin-create-user-form");
    const createRole = $("admin-create-role");

    if (!usersRoot && !pendingRoot && !knowledgeRoot && !createForm) return;
    const attachListeners = usersRoot?.dataset.initialized !== "true";
    if (usersRoot) usersRoot.dataset.initialized = "true";

    const message = (value, error = false) => {
        const activePage = document.querySelector(".page-section:not(.hidden)");
        const statusByPage = {
            "page-admin-dashboard": "admin-status",
            "page-admin-users": "admin-users-status",
            "page-admin-approvals": "admin-approval-status",
            "page-admin-knowledge": "admin-knowledge-status"
        };
        const node = $(statusByPage[activePage?.id] || "admin-status");
        if (!node) return;
        node.textContent = value;
        node.classList.toggle("is-error", error);
    };

    const createMessage = (value, error = false) => {
        const node = $("admin-create-user-status");
        if (!node) return;
        node.textContent = value;
        node.classList.toggle("is-error", error);
    };

    const makeButton = (label, action, variant = "primary") => {
        const element = document.createElement("button");
        element.type = "button";
        element.className = variant === "danger"
            ? "wa-button wa-button-danger"
            : variant === "secondary"
                ? "wa-button wa-button-secondary"
                : "wa-button";
        element.textContent = label;
        element.addEventListener("click", action);
        return element;
    };

    const addText = (parent, value, tag = "p") => {
        const element = document.createElement(tag);
        element.textContent = value ?? "";
        parent.append(element);
        return element;
    };

    const formatRole = (role) => String(role || "")
        .replaceAll("_", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase());

    const formatLocation = (user) => [
        user.village, user.mandal, user.district, user.state
    ].filter(Boolean).join(", ") || "Not provided";

    const setStat = (id, value) => {
        const node = $(id);
        if (node) node.textContent = String(value);
    };

    async function loadOverview() {
        try {
            const [users, pending, assignments] = await Promise.all([
                apiRequest("/admin/users"),
                apiRequest("/admin/registrations/pending"),
                apiRequest("/admin/assignments")
            ]);
            setStat("admin-stat-users", users.length);
            setStat("admin-stat-pending", pending.length);
            setStat("admin-stat-assignments", assignments.length);
        } catch (error) {
            message(error.message || "Unable to load administration overview.", true);
        }
    }

    async function updateApproval(user, approved) {
        const action = approved ? "approve" : "reject";
        if (!window.confirm(`Are you sure you want to ${action} ${user.full_name}'s registration?`)) return;

        try {
            await apiRequest(`/admin/users/${encodeURIComponent(user.id)}/approval`, {
                method: "PATCH",
                body: JSON.stringify({ approved })
            });
            message(approved
                ? `${user.full_name} is approved and can now sign in.`
                : `${user.full_name}'s registration was rejected.`);
            await Promise.all([loadPendingRegistrations(), loadUsers(), loadOverview()]);
        } catch (error) {
            message(error.message || `Unable to ${action} this registration.`, true);
        }
    }

    async function loadPendingRegistrations() {
        if (!pendingRoot) return;
        pendingRoot.replaceChildren();

        try {
            const pending = await apiRequest("/admin/registrations/pending");
            if (!Array.isArray(pending) || pending.length === 0) {
                addText(pendingRoot, "There are no pending registrations.");
                return;
            }

            pending.forEach((user) => {
                const card = document.createElement("article");
                card.className = "wa-list-card";
                addText(card, user.full_name || "Unnamed user", "h3");
                addText(card, `Role: ${formatRole(user.role)}`);
                addText(card, `Email: ${user.email || "Not provided"}`);
                addText(card, `Mobile: ${user.mobile_number || "Not provided"}`);

                if (user.role === "patient") {
                    addText(card, `Location: ${formatLocation(user)}`);
                    if (user.health_information) {
                        addText(card, `Basic health information: ${user.health_information}`);
                    }
                } else {
                    if (user.qualification) addText(card, `Qualification: ${user.qualification}`);
                    if (user.organization) addText(card, `Organization: ${user.organization}`);
                    if (user.service_area) addText(card, `Service area: ${user.service_area}`);
                }

                const actions = document.createElement("div");
                actions.className = "wa-actions";
                actions.append(
                    makeButton("Approve", () => updateApproval(user, true)),
                    makeButton("Reject", () => updateApproval(user, false), "danger")
                );
                card.append(actions);
                pendingRoot.append(card);
            });
        } catch (error) {
            addText(pendingRoot, error.message || "Unable to load pending registrations.");
            message("Could not load pending registrations.", true);
        }
    }

    function appendEditorField(form, labelText, name, value, type = "text", options = {}) {
        const label = document.createElement("label");
        const id = `edit-${name}-${Math.random().toString(36).slice(2, 8)}`;
        label.htmlFor = id;
        label.textContent = labelText;

        let field;
        if (options.select) {
            field = document.createElement("select");
            options.select.forEach(([optionValue, optionLabel]) => {
                const option = document.createElement("option");
                option.value = optionValue;
                option.textContent = optionLabel;
                field.append(option);
            });
        } else if (type === "textarea") {
            field = document.createElement("textarea");
            field.rows = options.rows || 2;
        } else {
            field = document.createElement("input");
            field.type = type;
        }

        field.id = id;
        field.name = name;
        field.value = value ?? "";
        if (options.required) field.required = true;
        if (options.maxLength) field.maxLength = options.maxLength;
        if (options.minLength) field.minLength = options.minLength;
        if (options.pattern) field.pattern = options.pattern;
        if (options.inputMode) field.inputMode = options.inputMode;
        form.append(label, field);
        return field;
    }

    function createUserEditor(user, card) {
        const form = document.createElement("form");
        form.className = "admin-edit-form";
        addText(form, "Edit account details", "h4");

        appendEditorField(form, "Full name", "full_name", user.full_name, "text", {
            required: true, minLength: 2, maxLength: 120
        });
        appendEditorField(form, "Email", "email", user.email, "email", { required: true });
        appendEditorField(form, "Mobile number", "mobile_number", user.mobile_number, "tel", {
            required: true, minLength: 10, maxLength: 10, pattern: "[6-9][0-9]{9}"
        });
        appendEditorField(form, "Preferred language", "preferred_language", user.preferred_language, "text", {
            select: [["en", "English"], ["te", "తెలుగు"], ["hi", "हिन्दी"], ["ta", "தமிழ்"], ["ml", "മലയാളം"]]
        });

        if (user.role === "patient") {
            appendEditorField(form, "State", "state", user.state, "text", { maxLength: 100 });
            appendEditorField(form, "District", "district", user.district, "text", { maxLength: 100 });
            appendEditorField(form, "Mandal", "mandal", user.mandal, "text", { maxLength: 100 });
            appendEditorField(form, "Village / Town", "village", user.village, "text", { maxLength: 120 });
            appendEditorField(form, "Basic health information", "health_information", user.health_information, "textarea", {
                rows: 3, maxLength: 1000
            });
        } else {
            appendEditorField(form, "Qualification", "qualification", user.qualification, "text", { maxLength: 200 });
            appendEditorField(form, "Organization", "organization", user.organization, "text", { maxLength: 200 });
            appendEditorField(form, "Service area", "service_area", user.service_area, "textarea", {
                rows: 2, maxLength: 300
            });
        }

        const actions = document.createElement("div");
        actions.className = "wa-actions";
        const save = document.createElement("button");
        save.type = "submit";
        save.className = "wa-button";
        save.textContent = "Save changes";
        const cancel = makeButton("Cancel", () => form.remove(), "secondary");
        actions.append(save, cancel);
        form.append(actions);

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!form.reportValidity()) return;
            const data = Object.fromEntries(new FormData(form).entries());
            data.full_name = data.full_name.trim();
            data.email = data.email.trim().toLowerCase();
            data.mobile_number = data.mobile_number.trim();

            save.disabled = true;
            try {
                await apiRequest(`/admin/users/${encodeURIComponent(user.id)}`, {
                    method: "PATCH",
                    body: JSON.stringify(data)
                });
                message(`${user.full_name}'s details were updated.`);
                await Promise.all([loadUsers(), loadOverview()]);
            } catch (error) {
                message(error.message || "Unable to update this account.", true);
                save.disabled = false;
            }
        });

        card.append(form);
    }

    async function updateUserStatus(user) {
        const nextStatus = !user.is_active;
        const prompt = nextStatus
            ? `Reactivate ${user.full_name}'s account? Previous assignments and consent will not be restored.`
            : `Deactivate ${user.full_name}'s account? Their assignments, profile consent and document shares will be disabled.`;
        if (!window.confirm(prompt)) return;

        try {
            await apiRequest(`/admin/users/${encodeURIComponent(user.id)}/status`, {
                method: "PATCH",
                body: JSON.stringify({ is_active: nextStatus })
            });
            message(`${user.full_name}'s account is now ${nextStatus ? "active" : "inactive"}.`);
            await Promise.all([loadUsers(), loadOverview()]);
        } catch (error) {
            message(error.message || "Account status update failed.", true);
        }
    }

    async function archiveUser(user) {
        if (!window.confirm(
            `Delete ${user.full_name}'s account? If it has linked health or care records, CareConnect will archive the account and retain those records. An unused account with no linked records will be permanently deleted.`
        )) return;

        try {
            const result = await apiRequest(`/admin/users/${encodeURIComponent(user.id)}`, {
                method: "DELETE"
            });
            message(result.message || `${user.full_name}'s account was processed.`);
            await Promise.all([loadUsers(), loadOverview()]);
        } catch (error) {
            message(error.message || "Unable to archive this account.", true);
        }
    }

    async function loadUsers() {
        if (!usersRoot) return;
        usersRoot.replaceChildren();

        try {
            const users = await apiRequest("/admin/users");
            if (!Array.isArray(users) || users.length === 0) {
                addText(usersRoot, "No accounts are available.");
                return;
            }

            users.forEach((user) => {
                const card = document.createElement("article");
                card.className = "wa-list-card";
                addText(card, user.full_name || "Unnamed user", "h3");
                addText(card, `Email: ${user.email || "Not provided"}`);
                addText(card, `Mobile: ${user.mobile_number || "Not provided"}`);
                addText(card, `Role: ${formatRole(user.role)}`);
                if (user.role === "patient") {
                    addText(card, `Location: ${formatLocation(user)}`);
                } else if (user.role === "healthcare_worker") {
                    addText(card, `Qualification: ${user.qualification || "Not provided"}`);
                    addText(card, `Organization: ${user.organization || "Not provided"}`);
                    addText(card, `Service area: ${user.service_area || "Not provided"}`);
                }
                addText(card, `Approval: ${user.approval_status || "Unknown"}`);
                addText(card, `Account: ${user.is_active ? "Active" : "Inactive"}`);
                addText(card, `Contact verification: ${user.is_verified ? "Verified" : "Not verified"}`);

                const actions = document.createElement("div");
                actions.className = "wa-actions";

                if (user.role !== "admin") {
                    actions.append(
                        makeButton("Edit details", () => {
                            const existingEditor = card.querySelector(".admin-edit-form");
                            if (existingEditor) {
                                existingEditor.remove();
                            } else {
                                createUserEditor(user, card);
                            }
                        }, "secondary")
                    );

                    if (user.is_active) {
                        actions.append(
                            makeButton("Deactivate", () => updateUserStatus(user), "danger")
                        );
                    } else if (user.approval_status === "approved") {
                        actions.append(
                            makeButton("Activate", () => updateUserStatus(user), "primary")
                        );
                    } else {
                        addText(card, "This account must be approved before it can be activated.");
                    }

                    actions.append(
                        makeButton("Archive account", () => archiveUser(user), "danger")
                    );
                } else {
                    addText(card, "Administrator account — protected from user management actions.");
                }

                card.append(actions);
                usersRoot.append(card);
            });
            message(`${users.length} account(s) loaded.`);
        } catch (error) {
            addText(usersRoot, error.message || "Unable to load user accounts.");
            message(error.message || "Unable to load user accounts.", true);
        }
    }

    function updateCreateFields() {
        if (!createRole) return;
        const isWorker = createRole.value === "healthcare_worker";
        const location = $("admin-create-location-fields");
        const worker = $("admin-create-worker-fields");
        location?.classList.toggle("hidden", isWorker);
        worker?.classList.toggle("hidden", !isWorker);

        ["admin-create-state", "admin-create-district", "admin-create-mandal", "admin-create-village"]
            .forEach((id) => {
                const field = $(id);
                if (field) field.required = !isWorker;
            });
        const qualification = $("admin-create-qualification");
        const serviceArea = $("admin-create-service-area");
        if (qualification) qualification.required = isWorker;
        if (serviceArea) serviceArea.required = isWorker;
    }

    async function createUserForm(event) {
        event.preventDefault();
        createMessage("");
        updateCreateFields();
        if (!createForm.reportValidity()) return;

        const role = createRole?.value;
        const mobile = $("admin-create-mobile")?.value.trim() || "";
        if (!/^[6-9]\d{9}$/.test(mobile)) {
            createMessage("Enter a valid 10-digit Indian mobile number.", true);
            return;
        }

        const userData = {
            full_name: $("admin-create-name")?.value.trim(),
            email: $("admin-create-email")?.value.trim().toLowerCase(),
            mobile_number: mobile,
            password: $("admin-create-password")?.value,
            role,
            preferred_language: $("admin-create-language")?.value || "en"
        };

        if (role === "patient") {
            Object.assign(userData, {
                state: $("admin-create-state")?.value.trim(),
                district: $("admin-create-district")?.value.trim(),
                mandal: $("admin-create-mandal")?.value.trim(),
                village: $("admin-create-village")?.value.trim(),
                health_information: $("admin-create-health-info")?.value.trim() || null
            });
        } else {
            Object.assign(userData, {
                qualification: $("admin-create-qualification")?.value.trim(),
                organization: $("admin-create-organization")?.value.trim() || null,
                service_area: $("admin-create-service-area")?.value.trim()
            });
        }

        const submit = createForm.querySelector('button[type="submit"]');
        if (submit) submit.disabled = true;

        try {
            await apiRequest("/admin/users", {
                method: "POST",
                body: JSON.stringify(userData)
            });
            createForm.reset();
            if ($("admin-create-state")) $("admin-create-state").value = "Andhra Pradesh";
            updateCreateFields();
            createMessage("Account created successfully and approved access is enabled.");
            message("New account created successfully.");
            await Promise.all([loadUsers(), loadOverview()]);
        } catch (error) {
            createMessage(error.message || "Unable to create the account.", true);
        } finally {
            if (submit) submit.disabled = false;
        }
    }

    async function reviewKnowledge(id, approved) {
        const action = approved ? "approve and publish" : "reject / unpublish";
        if (!window.confirm(`Are you sure you want to ${action} this entry?`)) return;
        try {
            await apiRequest(
                `/admin/knowledge/${encodeURIComponent(kindSelect.value)}/${encodeURIComponent(id)}/review`,
                {
                    method: "PATCH",
                    body: JSON.stringify({ approved, publish: approved })
                }
            );
            message("Content review decision saved.");
            await loadKnowledge();
        } catch (error) {
            message(error.message || "Review update failed.", true);
        }
    }

    function renderKnowledgeValue(parent, value, label = "") {
        if (label) addText(parent, label, "h4");
        if (value === null || value === undefined || value === "") {
            addText(parent, "Not provided");
            return;
        }
        if (Array.isArray(value)) {
            if (!value.length) {
                addText(parent, "No entries");
                return;
            }
            const list = document.createElement("ul");
            value.forEach((entry) => {
                const li = document.createElement("li");
                if (entry && typeof entry === "object") {
                    const title = entry.name || entry.title || entry.source || "Source";
                    const text = document.createElement("span");
                    text.textContent = title;
                    li.append(text);
                    if (entry.url && /^https?:\/\//i.test(entry.url)) {
                        const link = document.createElement("a");
                        link.href = entry.url;
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";
                        link.textContent = "Open source";
                        li.append(" · ", link);
                    }
                    Object.entries(entry).forEach(([key, nested]) => {
                        if (["name", "title", "source", "url"].includes(key)) return;
                        const detail = document.createElement("p");
                        detail.textContent = `${key}: ${typeof nested === "object" ? JSON.stringify(nested) : String(nested)}`;
                        li.append(detail);
                    });
                } else {
                    li.textContent = String(entry);
                }
                list.append(li);
            });
            parent.append(list);
            return;
        }
        if (typeof value === "object") {
            const languageKeys = Object.keys(value).filter(key => ["en", "te", "hi", "ta", "ml"].includes(key));
            if (languageKeys.length) {
                languageKeys.forEach(language => {
                    const block = document.createElement("div");
                    block.className = "knowledge-language-block";
                    addText(block, ({en:"English",te:"Telugu",hi:"Hindi",ta:"Tamil",ml:"Malayalam"})[language] || language.toUpperCase(), "strong");
                    renderKnowledgeValue(block, value[language]);
                    parent.append(block);
                });
            } else {
                Object.entries(value).forEach(([key, nested]) => renderKnowledgeValue(parent, nested, key.replaceAll("_", " ")));
            }
            return;
        }
        const paragraph = document.createElement("p");
        paragraph.textContent = String(value);
        parent.append(paragraph);
    }

    function appendKnowledgeEditorField(form, key, value) {
        const section = document.createElement("fieldset");
        section.className = "knowledge-edit-field";
        const legend = document.createElement("legend");
        legend.textContent = key.replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());
        section.append(legend);

        const addInput = (labelText, fieldValue, language = "") => {
            const label = document.createElement("label");
            label.textContent = language
                ? `${labelText} — ${{en:"English",te:"Telugu",hi:"Hindi",ta:"Tamil",ml:"Malayalam"}[language] || language.toUpperCase()}`
                : labelText;
            const control = document.createElement("textarea");
            control.rows = 3;
            const isStringList = Array.isArray(fieldValue) && fieldValue.every(entry => typeof entry === "string");
            control.value = isStringList
                ? fieldValue.join("\n")
                : typeof fieldValue === "string" ? fieldValue : JSON.stringify(fieldValue, null, 2);
            control.dataset.knowledgeKey = key;
            if (language) control.dataset.knowledgeLanguage = language;
            control.dataset.knowledgeFormat = isStringList
                ? "lines"
                : fieldValue && typeof fieldValue === "object" ? "json" : "text";
            label.append(control);
            section.append(label);
        };

        if (value && typeof value === "object" && !Array.isArray(value)) {
            const languages = Object.keys(value).filter(language => ["en", "te", "hi", "ta", "ml"].includes(language));
            if (languages.length) {
                languages.forEach(language => addInput(key, value[language], language));
            } else {
                addInput(key, value);
            }
        } else {
            addInput(key, value);
        }
        form.append(section);
    }

    function buildKnowledgeEditor(item, card) {
        const form = document.createElement("form");
        form.className = "knowledge-edit-form";
        addText(form, "Edit health content", "h3");
        const editable = ["topic", "keywords", "question", "answer", "title", "summary", "warning_signs", "action", "key_points", "source", "sources", "population"];
        editable.forEach(key => {
            if (Object.prototype.hasOwnProperty.call(item, key)) {
                appendKnowledgeEditorField(form, key, item[key]);
            }
        });
        const actions = document.createElement("div");
        actions.className = "wa-actions";
        const save = makeButton("Save content", () => {}, "primary");
        save.type = "submit";
        const cancel = makeButton("Cancel", () => form.remove(), "secondary");
        actions.append(save, cancel);
        form.append(actions);

        form.addEventListener("submit", async event => {
            event.preventDefault();
            const updates = {};
            try {
                form.querySelectorAll("[data-knowledge-key]").forEach(control => {
                    const key = control.dataset.knowledgeKey;
                    const language = control.dataset.knowledgeLanguage;
                    const format = control.dataset.knowledgeFormat;
                    let value;
                    if (format === "json") value = JSON.parse(control.value || "null");
                    else if (format === "lines") value = control.value.split("\n").map(line => line.trim()).filter(Boolean);
                    else value = control.value.trim();
                    if (language) {
                        updates[key] ||= structuredClone(item[key]);
                        updates[key][language] = value;
                    } else {
                        updates[key] = value;
                    }
                });
            } catch {
                message("One of the JSON source fields is invalid. Correct it before saving.", true);
                return;
            }
            save.disabled = true;
            try {
                await apiRequest(`/admin/knowledge/${encodeURIComponent(kindSelect.value)}/${encodeURIComponent(item.id)}`, {
                    method: "PATCH",
                    body: JSON.stringify(updates)
                });
                message("Content saved. It is now unpublished and requires review again.");
                await loadKnowledge();
            } catch (error) {
                message(error.message || "Unable to save content changes.", true);
                save.disabled = false;
            }
        });
        card.append(form);
    }

    async function verifyKnowledgeSources(item) {
        if (!window.confirm("Have you checked the listed source references and confirmed they still support this content?")) return;
        try {
            await apiRequest(`/admin/knowledge/${encodeURIComponent(kindSelect.value)}/${encodeURIComponent(item.id)}/source-verification`, {
                method: "PATCH",
                body: JSON.stringify({ verified: true, reviewer_note: "Source references rechecked by administrator." })
            });
            message("Source verification recorded. You can now approve the entry for publication.");
            await loadKnowledge();
        } catch (error) {
            message(error.message || "Unable to record source verification.", true);
        }
    }

    async function loadKnowledge() {
        if (!knowledgeRoot || !kindSelect) return;
        knowledgeRoot.replaceChildren();

        try {
            const entries = await apiRequest(
                `/admin/knowledge/${encodeURIComponent(kindSelect.value || "faqs")}`
            );
            if (!Array.isArray(entries) || entries.length === 0) {
                addText(knowledgeRoot, "No entries are available in this collection.");
                return;
            }

            entries.forEach(item => {
                const card = document.createElement("article");
                card.className = "wa-list-card knowledge-review-card";
                const titleValue = item.question?.en || item.title?.en || item.topic || item.id;
                addText(card, titleValue, "h3");
                addText(card, `ID: ${item.id} · Review: ${item.review_status || "Not reviewed"} · ${item.published ? "Published" : "Unpublished"}`);

                const details = document.createElement("details");
                details.className = "knowledge-content-details";
                const summary = document.createElement("summary");
                summary.textContent = "View full content and translations";
                details.append(summary);
                ["topic", "keywords", "question", "answer", "title", "summary", "warning_signs", "action", "key_points", "source", "sources", "population"].forEach(key => {
                    if (Object.prototype.hasOwnProperty.call(item, key)) {
                        renderKnowledgeValue(details, item[key], key.replaceAll("_", " "));
                    }
                });
                card.append(details);

                const actions = document.createElement("div");
                actions.className = "wa-actions";
                actions.append(makeButton("Edit content", () => {
                    const existing = card.querySelector(".knowledge-edit-form");
                    if (existing) existing.remove();
                    else buildKnowledgeEditor(item, card);
                }, "secondary"));

                const sourceBased = item.publication_status === "source_based_educational";
                const sourceReady = item.source_verified === true && Boolean(item.source_checked_at);
                if (sourceBased && sourceReady) {
                    actions.append(makeButton("Approve & publish", () => reviewKnowledge(item.id, true)));
                } else if (sourceBased) {
                    actions.append(makeButton("Confirm sources rechecked", () => verifyKnowledgeSources(item), "secondary"));
                    addText(card, "After editing, recheck the listed source references before publication.");
                } else {
                    addText(card, "This entry requires an authorized clinical review and cannot be published by the general administrator.");
                }
                actions.append(makeButton("Reject / unpublish", () => reviewKnowledge(item.id, false), "danger"));
                card.append(actions);
                knowledgeRoot.append(card);
            });
        } catch (error) {
            addText(knowledgeRoot, error.message || "Unable to load health content.");
            message(error.message || "Unable to load health content.", true);
        }
    }

    if (attachListeners) {
        $("admin-refresh-users")?.addEventListener("click", async () => {
            await Promise.all([loadUsers(), loadOverview()]);
        });
        $("admin-refresh-approvals")?.addEventListener("click", async () => {
            await Promise.all([loadPendingRegistrations(), loadOverview()]);
        });
        $("admin-refresh-knowledge")?.addEventListener("click", loadKnowledge);
        kindSelect?.addEventListener("change", loadKnowledge);
        createRole?.addEventListener("change", updateCreateFields);
        createForm?.addEventListener("submit", createUserForm);
    }

    updateCreateFields();
    loadOverview();
    loadUsers();
    loadPendingRegistrations();
    loadKnowledge();
}
