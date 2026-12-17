import {
    getDocuments,
    uploadDocument,
    deleteDocument,
    getDocumentPreview
} from "../services/document-service.js";

let documents = [];
let selectedDocument = null;
let previewObjectUrl = null;
let isUploading = false;

const categoryLabels = {
    prescription: "Prescription",
    discharge_summary: "Discharge Summary",
    medical_report: "Medical Report",
    other: "Other"
};

function getElement(id) {
    return document.getElementById(id);
}

function announceDocumentChange(documentId) {
    document.dispatchEvent(new CustomEvent("careconnect:document-changed", {
        detail: { documentId: documentId || null }
    }));
}

function showUploadStatus(message, type = "info") {
    const element = getElement("upload-status");

    element.textContent = message;
    element.className = `alert ${type}`;
    element.classList.remove("hidden");
}

function showAppError(message) {
    const element = getElement("app-error");

    element.textContent = message;
    element.classList.remove("hidden");
}

function clearAppError() {
    const element = getElement("app-error");

    element.textContent = "";
    element.classList.add("hidden");
}

function formatFileSize(bytes) {
    if (!Number.isFinite(bytes)) return "Size unavailable";

    if (bytes < 1024) return `${bytes} B`;

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleDateString();
}

function createTextElement(tag, text, className = "") {
    const element = document.createElement(tag);
    element.textContent = text;

    if (className) {
        element.className = className;
    }

    return element;
}

function createDocumentCard(documentItem, compact = false) {
    const card = document.createElement("article");
    card.className = "document-item";

    const details = document.createElement("div");
    details.className = "document-item-details";

    details.appendChild(
        createTextElement(
            "h3",
            documentItem.original_filename || "Untitled document"
        )
    );

    const category =
        categoryLabels[documentItem.category] || "Document";

    details.appendChild(
        createTextElement("p", category)
    );

    details.appendChild(
        createTextElement(
            "p",
            `${formatFileSize(documentItem.file_size)} · ${formatDate(documentItem.uploaded_at)}`
        )
    );

    details.appendChild(
        createTextElement(
            "p",
            `Status: ${documentItem.processing_status || "Uploaded"}`
        )
    );

    const actions = document.createElement("div");
    actions.className = "document-actions";

    const viewButton = document.createElement("button");
    viewButton.type = "button";
    viewButton.className = "button-secondary";
    viewButton.textContent = "View";

    viewButton.addEventListener("click", () => {
        openDocument(documentItem);
    });

    actions.appendChild(viewButton);

    if (!compact) {
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "button-danger";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", () => {
            removeDocument(documentItem);
        });

        actions.appendChild(deleteButton);
    }

    card.append(details, actions);

    return card;
}

function renderDocumentList(containerId, items, compact = false) {
    const container = getElement(containerId);
    container.replaceChildren();

    if (!items.length) {
        const message = compact
            ? "Your recent documents will appear here."
            : "You have not uploaded any documents yet.";

        const emptyState = createTextElement(
            "p",
            message,
            "empty-state"
        );

        container.appendChild(emptyState);
        return;
    }

    const visibleItems = compact ? items.slice(0, 3) : items;

    visibleItems.forEach((item) => {
        container.appendChild(
            createDocumentCard(item, compact)
        );
    });
}

function renderDocuments() {
    renderDocumentList("all-documents", documents);
    renderDocumentList("recent-documents", documents, true);
}

function closeDocumentPreview() {
    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
    }

    selectedDocument = null;
    announceDocumentChange(null);

    const workspace = getElement("document-workspace");
    workspace.classList.add("hidden");

    const preview = getElement("document-preview");

    if (preview) {
        preview.replaceChildren();
    }

    getElement("selected-document-name").textContent = "";
    getElement("document-status").textContent = "";
    getElement("processing-results").replaceChildren();
    getElement("analysis-results").replaceChildren();
}

function getOrCreatePreviewContainer() {
    let preview = getElement("document-preview");

    if (!preview) {
        preview = document.createElement("div");
        preview.id = "document-preview";
        preview.className = "document-preview";

        getElement("document-status").before(preview);
    }

    return preview;
}

async function openDocument(documentItem) {
    clearAppError();

    const workspace = getElement("document-workspace");
    const preview = getOrCreatePreviewContainer();

    closeDocumentPreview();

    selectedDocument = documentItem;
    announceDocumentChange(documentItem.id);
    workspace.classList.remove("hidden");

    getElement("selected-document-name").textContent =
        documentItem.original_filename || "Selected document";

    getElement("document-status").textContent =
        "Loading document preview...";

    try {
        const blob = await getDocumentPreview(documentItem.id);

        // The selection may have changed while the request was running.
        if (!selectedDocument || selectedDocument.id !== documentItem.id) {
            return;
        }

        const safeBlob = new Blob([blob], {
            type: documentItem.mime_type || blob.type
        });

        previewObjectUrl = URL.createObjectURL(safeBlob);
        preview.replaceChildren();

        if (safeBlob.type === "application/pdf") {
            const frame = document.createElement("iframe");
            frame.src = previewObjectUrl;
            frame.title = "Medical document preview";
            frame.className = "document-preview-frame";

            preview.appendChild(frame);
        } else if (safeBlob.type.startsWith("image/")) {
            const image = document.createElement("img");
            image.src = previewObjectUrl;
            image.alt = "Uploaded medical document";
            image.className = "document-preview-image";

            preview.appendChild(image);
        } else {
            getElement("document-status").textContent =
                "Preview is not available for this file type.";
        }

        if (safeBlob.type === "application/pdf" ||
            safeBlob.type.startsWith("image/")) {
            getElement("document-status").textContent =
                "Original uploaded document";
        }
    } catch (error) {
        getElement("document-status").textContent = error.message;
    }
}

async function removeDocument(documentItem) {
    const confirmed = window.confirm(
        `Delete "${documentItem.original_filename}"? This cannot be undone.`
    );

    if (!confirmed) return;

    clearAppError();

    try {
        await deleteDocument(documentItem.id);

        if (selectedDocument?.id === documentItem.id) {
            closeDocumentPreview();
        }

        await refreshDocuments();
        showUploadStatus("Document deleted successfully.", "success");
    } catch (error) {
        showAppError(error.message);
    }
}

async function refreshDocuments() {
    clearAppError();

    try {
        const result = await getDocuments();

        documents = Array.isArray(result) ? result : [];
        renderDocuments();

        if (selectedDocument) {
            const stillExists = documents.some(
                (item) => item.id === selectedDocument.id
            );

            if (!stillExists) {
                closeDocumentPreview();
            }
        }
    } catch (error) {
        showAppError(error.message);
    }
}

async function handleDocumentUpload(event) {
    event.preventDefault();

    if (isUploading) return;

    const category = getElement("document-category").value;
    const fileInput = getElement("document-file");
    const file = fileInput.files[0];

    if (!category) {
        showUploadStatus("Please select a document category.", "error");
        return;
    }

    if (!file) {
        showUploadStatus("Please choose a document to upload.", "error");
        return;
    }

    const allowedTypes = [
        "application/pdf",
        "image/png",
        "image/jpeg"
    ];

    if (!allowedTypes.includes(file.type)) {
        showUploadStatus(
            "Choose a PDF, PNG or JPG/JPEG document.",
            "error"
        );
        return;
    }

    const maxSize = 5 * 1024 * 1024;

    if (file.size > maxSize) {
        showUploadStatus("The maximum file size is 5 MB.", "error");
        return;
    }

    const formData = new FormData();
    formData.append("category", category);
    formData.append("file", file);

    const submitButton = event.submitter ||
        getElement("upload-form").querySelector('[type="submit"]');

    isUploading = true;

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Uploading...";
    }

    showUploadStatus("Uploading your document...", "info");

    try {
        await uploadDocument(formData);

        getElement("upload-form").reset();

        showUploadStatus(
            "Document uploaded successfully.",
            "success"
        );

        await refreshDocuments();
    } catch (error) {
        showUploadStatus(error.message, "error");
    } finally {
        isUploading = false;

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "Upload Document";
        }
    }
}

export function initializeDocuments() {
    const uploadForm = getElement("upload-form");
    if (!uploadForm) return;

    if (uploadForm.dataset.initialized !== "true") {
        uploadForm.dataset.initialized = "true";
        uploadForm.addEventListener("submit", handleDocumentUpload);
        getElement("refresh-documents")?.addEventListener("click", refreshDocuments);
        getElement("close-workspace")?.addEventListener("click", closeDocumentPreview);
        document.addEventListener("careconnect:logout", () => {
            documents = [];
            closeDocumentPreview();
            renderDocuments();
        });
    }

    // Re-fetch after a different user signs in, without duplicating handlers.
    refreshDocuments();
}
export function getSelectedDocumentId() {
    return selectedDocument?.id || null;
}