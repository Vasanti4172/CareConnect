
import { apiRequest } from "../config/api.js";

export function initializeCareTeamPatient() {
    const root = document.getElementById("patient-care-team");

    if (!root) return;
    root.dataset.initialized = "true";

    const message = document.getElementById("patient-care-team-status");

    const showMessage = (text, error = false) => {
        if (message) {
            message.textContent = text;
            message.classList.toggle("is-error", error);
        }
    };

    const createButton = (text, className, onClick) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.textContent = text;
        button.addEventListener("click", onClick);
        return button;
    };

    const loadCareTeam = async () => {
        root.replaceChildren();
        showMessage("Loading your healthcare team...");

        try {
            const [workers, accesses, documents, shares, caregiverPrefs] =
                await Promise.all([
                    apiRequest("/patient/assigned-workers"),
                    apiRequest("/patient/worker-access"),
                    apiRequest("/documents"),
                    apiRequest("/patient/documents/shares"),
                    apiRequest("/patient/caregiver-alert-preferences")
                ]);

            if (!Array.isArray(workers) || workers.length === 0) {
                showMessage("No healthcare worker has been assigned yet.");
                root.textContent =
                    "Please contact your care administrator for assistance.";
                return;
            }

            const accessList = Array.isArray(accesses) ? accesses : [];
            const documentList = Array.isArray(documents) ? documents : [];
            const shareList = Array.isArray(shares) ? shares : [];
            const caregiverPreferenceList = Array.isArray(caregiverPrefs) ? caregiverPrefs : [];

            workers.forEach((worker) => {
                const card = document.createElement("article");
                card.className = "wa-list-card";

                const heading = document.createElement("h3");
                heading.textContent = worker.full_name || "Healthcare Worker";

                const email = document.createElement("p");
                email.textContent = [
                    worker.email,
                    worker.mobile_number ? `Mobile: ${worker.mobile_number}` : null
                ].filter(Boolean).join(" · ");

                const role = document.createElement("p");
                role.textContent = "Your assigned healthcare worker";

                card.append(heading, role, email);

                const access = accessList.find(
                    item => item.worker_id === worker.id && item.is_active
                );

                const accessHeading = document.createElement("h4");
                accessHeading.textContent = "Profile access";
                card.appendChild(accessHeading);

                if (access) {
                    const preference = caregiverPreferenceList.find(item => item.access_id === access.id);
                    const alertLabel = document.createElement("label");
                    alertLabel.className = "caregiver-alert-toggle";
                    const alertToggle = document.createElement("input");
                    alertToggle.type = "checkbox";
                    alertToggle.checked = Boolean(preference?.enabled);
                    alertToggle.addEventListener("change", async () => {
                        alertToggle.disabled = true;
                        try {
                            await apiRequest(`/patient/worker-access/${encodeURIComponent(access.id)}/caregiver-alerts`, { method: "PATCH", body: JSON.stringify({ enabled: alertToggle.checked }) });
                            showMessage(alertToggle.checked ? "Caregiver alerts enabled for this worker." : "Caregiver alerts disabled.");
                        } catch (error) { alertToggle.checked = !alertToggle.checked; showMessage(error.message, true); }
                        finally { alertToggle.disabled = false; }
                    });
                    alertLabel.append(alertToggle, document.createTextNode(" Allow this worker to receive my help requests and missed-dose alerts"));
                    card.appendChild(alertLabel);

                    const granted = document.createElement("p");
                    granted.textContent =
                        "You have granted this worker access to your shared profile.";
                    card.appendChild(granted);

                    card.appendChild(
                        createButton(
                            "Revoke profile access",
                            "button-danger",
                            async () => {
                                if (!window.confirm(
                                    "Revoke this worker's profile access and all their active document shares?"
                                )) return;

                                try {
                                    await apiRequest(
                                        `/patient/worker-access/${encodeURIComponent(access.id)}`,
                                        { method: "DELETE" }
                                    );

                                    showMessage("Profile access revoked.");
                                    await loadCareTeam();
                                } catch (error) {
                                    showMessage(error.message, true);
                                }
                            }
                        )
                    );
                } else {
                    const denied = document.createElement("p");
                    denied.textContent =
                        "This worker cannot access your profile or documents until you grant permission.";
                    card.appendChild(denied);

                    card.appendChild(
                        createButton(
                            "Grant profile access",
                            "primary-button",
                            async () => {
                                try {
                                    await apiRequest("/patient/worker-access/grant", {
                                        method: "POST",
                                        body: JSON.stringify({
                                            worker_email: worker.email
                                        })
                                    });

                                    showMessage("Profile access granted.");
                                    await loadCareTeam();
                                } catch (error) {
                                    showMessage(error.message, true);
                                }
                            }
                        )
                    );
                }

                const documentHeading = document.createElement("h4");
                documentHeading.textContent = "Share individual documents";
                card.appendChild(documentHeading);

                if (!access) {
                    const note = document.createElement("p");
                    note.textContent =
                        "Grant profile access first to enable individual document sharing.";
                    card.appendChild(note);
                } else if (documentList.length === 0) {
                    const note = document.createElement("p");
                    note.textContent = "You have not uploaded any documents yet.";
                    card.appendChild(note);
                } else {
                    documentList.forEach((doc) => {
                        const row = document.createElement("div");
                        row.className = "wa-list-card";

                        const name = document.createElement("p");
                        name.textContent =
                            `${doc.original_filename || "Document"} · ${doc.category || "Other"}`;

                        const existingShare = shareList.find(
                            item =>
                                item.document_id === doc.id &&
                                item.worker_id === worker.id &&
                                item.is_active
                        );

                        row.appendChild(name);

                        if (existingShare) {
                            const status = document.createElement("p");
                            status.textContent = "Shared with this worker.";
                            row.appendChild(status);

                            row.appendChild(
                                createButton(
                                    "Stop sharing",
                                    "button-danger",
                                    async () => {
                                        try {
                                            await apiRequest(
                                                `/patient/documents/${encodeURIComponent(doc.id)}/share/${encodeURIComponent(worker.id)}`,
                                                { method: "DELETE" }
                                            );

                                            showMessage("Document sharing revoked.");
                                            await loadCareTeam();
                                        } catch (error) {
                                            showMessage(error.message, true);
                                        }
                                    }
                                )
                            );
                        } else {
                            row.appendChild(
                                createButton(
                                    "Share document",
                                    "button-secondary",
                                    async () => {
                                        try {
                                            await apiRequest(
                                                `/patient/documents/${encodeURIComponent(doc.id)}/share/${encodeURIComponent(worker.id)}`,
                                                { method: "POST" }
                                            );

                                            showMessage("Document shared successfully.");
                                            await loadCareTeam();
                                        } catch (error) {
                                            showMessage(error.message, true);
                                        }
                                    }
                                )
                            );
                        }

                        card.appendChild(row);
                    });
                }

                root.appendChild(card);
            });

            showMessage(`${workers.length} assigned healthcare worker(s) loaded.`);
        } catch (error) {
            showMessage(
                error.message || "Unable to load your healthcare team.",
                true
            );
        }
    };

    loadCareTeam();
}
