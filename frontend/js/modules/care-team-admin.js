import { apiRequest } from "../config/api.js";

const $ = (id) => document.getElementById(id);

export function initializeCareTeamAdmin() {
    const patient = $("care-team-patient");
    const worker = $("care-team-worker");
    const list = $("care-team-assignments");
    const status = $("care-team-status");
    const assignButton = $("care-team-assign");

    if (!patient || !worker || !list || !assignButton) return;

    const attachListeners = assignButton.dataset.initialized !== "true";
    assignButton.dataset.initialized = "true";

    const say = (value, error = false) => {
        if (!status) return;
        status.textContent = value;
        status.classList.toggle("is-error", error);
    };

    const load = async () => {
        try {
            const [data, assignments] = await Promise.all([
                apiRequest("/admin/assignable-users"),
                apiRequest("/admin/assignments")
            ]);

            patient.replaceChildren();
            worker.replaceChildren();

            (data.patients || []).forEach((item) => {
                const option = document.createElement("option");
                option.value = item.id;
                option.textContent = `${item.full_name} (${item.email})`;
                patient.append(option);
            });

            (data.workers || []).forEach((item) => {
                const option = document.createElement("option");
                option.value = item.id;
                option.textContent = `${item.full_name} (${item.email})`;
                worker.append(option);
            });

            list.replaceChildren();
            if (!assignments.length) {
                list.textContent = "No active patient assignments.";
                return;
            }

            assignments.forEach((assignment) => {
                const row = document.createElement("article");
                row.className = "wa-list-card";

                const label = document.createElement("p");
                label.textContent = `${assignment.patient_name} → ${assignment.worker_name}`;

                const remove = document.createElement("button");
                remove.type = "button";
                remove.className = "wa-button wa-button-danger";
                remove.textContent = "Deactivate assignment";
                remove.addEventListener("click", async () => {
                    if (!window.confirm(
                        "Deactivate this assignment? The patient's consent and document shares with this worker will also be revoked."
                    )) return;

                    try {
                        await apiRequest(
                            `/admin/assignments/${encodeURIComponent(assignment.id)}`,
                            { method: "DELETE" }
                        );
                        say("Assignment deactivated. Patient consent and document shares were revoked.");
                        await load();
                    } catch (error) {
                        say(error.message || "Unable to deactivate assignment.", true);
                    }
                });

                row.append(label, remove);
                list.append(row);
            });
        } catch (error) {
            say(error.message || "Unable to load care-team assignments.", true);
        }
    };

    if (attachListeners) {
        assignButton.addEventListener("click", async () => {
            if (!patient.value || !worker.value) {
                say("Select an approved patient and healthcare worker.", true);
                return;
            }

            assignButton.disabled = true;
            try {
                await apiRequest("/admin/assignments", {
                    method: "POST",
                    body: JSON.stringify({
                        patient_id: patient.value,
                        worker_id: worker.value
                    })
                });
                say("Patient assigned successfully.");
                await load();
            } catch (error) {
                say(error.message || "Assignment failed.", true);
            } finally {
                assignButton.disabled = false;
            }
        });
    }

    load();
}
