import { apiRequest, API_BASE_URL, getToken } from "../config/api.js";

export function renderWorkerSharedDocuments(patientId, container) {
    container.replaceChildren();

    const load = async () => {
        try {
            const documents = await apiRequest(
                `/worker/patients/${encodeURIComponent(patientId)}/documents`
            );

            if (!Array.isArray(documents) || documents.length === 0) {
                container.textContent = "No documents have been shared with you.";
                return;
            }

            documents.forEach((documentInfo) => {
                const row = document.createElement("div");
                row.className = "wa-list-card";

                const label = document.createElement("span");
                label.textContent = `${documentInfo.filename} · ${documentInfo.category}`;

                const link = document.createElement("a");
                link.href = `${API_BASE_URL}/worker/documents/${encodeURIComponent(documentInfo.id)}/view`;
                link.target = "_blank";
                link.rel = "noopener";
                link.textContent = "Open shared document";

                link.addEventListener("click", async (event) => {
                    event.preventDefault();

                    // Open the tab synchronously so browsers do not block it as a popup.
                    const openedWindow = window.open("about:blank", "_blank");
                    if (!openedWindow) {
                        const notice = document.createElement("small");
                        notice.textContent = "Allow pop-ups in your browser to open this shared document.";
                        row.append(notice);
                        return;
                    }
                    openedWindow.opener = null;

                    try {
                        const response = await fetch(link.href, {
                            headers: { Authorization: `Bearer ${getToken()}` }
                        });
                        if (!response.ok) {
                            throw new Error("Unable to open this shared document.");
                        }

                        const blob = await response.blob();
                        const objectUrl = URL.createObjectURL(blob);
                        openedWindow.location.href = objectUrl;
                        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 300000);
                    } catch (error) {
                        openedWindow.close();
                        const notice = document.createElement("small");
                        notice.textContent = error.message;
                        row.append(notice);
                    }
                });

                row.append(label, link);
                container.append(row);
            });
        } catch (error) {
            container.textContent = error.message || "Unable to load shared documents.";
        }
    };

    load();
}
