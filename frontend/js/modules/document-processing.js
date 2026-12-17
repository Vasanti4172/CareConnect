import {
    processDocument,
    analyzeDocument,
    simplifyDocument,
    translateDocument,
    summarizeDocument
} from "../services/document-service.js";

import {
    getSelectedDocumentId
} from "./documents.js";
import { speakText, stopSpeaking } from "../services/languageService.js";

let currentDocumentSummary = null;
let currentDocumentTranslation = null;
let summaryIsSpeaking = false;
let translationIsSpeaking = false;

function getElement(id) {
    return document.getElementById(id);
}

function getCurrentDocumentId() {
    const documentId = getSelectedDocumentId();

    if (!documentId) {
        throw new Error("Please open a document first.");
    }

    return documentId;
}

function showProcessingStatus(message) {
    const status = getElement("document-status");
    status.textContent = message;
}

function showError(message) {
    const error = getElement("app-error");
    error.textContent = message;
    error.classList.remove("hidden");
}

function clearError() {
    const error = getElement("app-error");
    error.textContent = "";
    error.classList.add("hidden");
}

function createText(tag, value, className = "") {
    const element = document.createElement(tag);
    element.textContent = value ?? "";

    if (className) {
        element.className = className;
    }

    return element;
}

function createResultCard(container, heading, content) {
    const card = document.createElement("section");
    card.className = "result-card";

    card.appendChild(createText("h3", heading));

    if (typeof content === "string") {
        card.appendChild(createText("p", content));
    } else {
        card.appendChild(content);
    }

    container.appendChild(card);
}

function createTextBlock(value) {
    const block = document.createElement("div");
    block.className = "medical-text-output";
    block.textContent = value || "No text was returned.";
    return block;
}

function createEvidenceDetails(label, value) {
    const details = document.createElement("details");
    details.className = "document-evidence-details";
    const summary = createText("summary", label);
    details.appendChild(summary);
    details.appendChild(createTextBlock(value));
    return details;
}

function renderProcessingResult(result) {
    const container = getElement("processing-results");
    container.replaceChildren();

    createResultCard(
        container,
        "Extraction status",
        `Status: ${result.status || "Not specified"} · Method: ${result.extraction_method || "Not specified"}`
    );

    createResultCard(
        container,
        "Next step",
        "Your text is ready. Create a concise summary for an easier explanation, translate it into your selected language, or review the original extracted text below."
    );

    const evidenceCard = document.createElement("section");
    evidenceCard.className = "result-card";
    evidenceCard.appendChild(createText("h3", "Original extracted text"));
    evidenceCard.appendChild(createEvidenceDetails("View extracted text", result.extracted_text));
    container.appendChild(evidenceCard);

    if (result.notice) {
        createResultCard(container, "Please check", result.notice);
    }
}

function renderAnalysisResult(result) {
    const container = getElement("analysis-results");
    container.replaceChildren();

    const groups = [
        ["Medicine candidates", result.medicine_candidates],
        ["Dosage candidates", result.dosage_candidates],
        ["Frequency candidates", result.frequency_candidates],
        ["Duration candidates", result.duration_candidates],
        ["Date candidates", result.date_candidates],
        ["Medical-term candidates", result.medical_term_candidates]
    ];

    groups.forEach(([heading, values]) => {
        const list = document.createElement("ul");

        if (Array.isArray(values) && values.length > 0) {
            values.forEach((value) => {
                list.appendChild(createText("li", value));
            });
        } else {
            list.appendChild(createText("li", "No candidates detected."));
        }

        createResultCard(container, heading, list);
    });

    if (result.notice) {
        createResultCard(container, "Important safety notice", result.notice);
    }
}

function renderSimplificationResult(result) {
    const container = getElement("processing-results");
    container.querySelector("#simplification-result-group")?.remove();
    const group = document.createElement("div");
    group.id = "simplification-result-group";

    createResultCard(
        group,
        "Readable text",
        createTextBlock(result.readable_text)
    );

    const explanations = Array.isArray(result.term_explanations)
        ? result.term_explanations
        : [];

    const explanationList = document.createElement("ul");

    if (explanations.length) {
        explanations.forEach((item) => {
            const listItem = document.createElement("li");

            if (item && typeof item === "object") {
                listItem.textContent = Object.entries(item)
                    .map(([key, value]) => `${key}: ${String(value)}`)
                    .join(" · ");
            } else {
                listItem.textContent = String(item);
            }

            explanationList.appendChild(listItem);
        });
    } else {
        explanationList.appendChild(
            createText("li", "No glossary explanations were returned.")
        );
    }

    createResultCard(
        group,
        "Medical term explanations",
        explanationList
    );

    if (result.notice) {
        createResultCard(group, "Important information", result.notice);
    }
    container.appendChild(group);
}

function renderTranslationResult(result) {
    const container = getElement("processing-results");
    container.querySelector("#translation-result-group")?.remove();
    const group = document.createElement("div");
    group.id = "translation-result-group";

    const languageNames = {
        en: "English", te: "Telugu", hi: "Hindi", ta: "Tamil", ml: "Malayalam"
    };

    const language = languageNames[result.target_language] ||
        result.target_language ||
        "Selected language";

    createResultCard(
        group,
        `Translated document text (${language})`,
        createTextBlock(result.translated_text)
    );

    const listenButton = createText("button", "🔊 Listen to translation", "secondary-button document-translation-listen");
    listenButton.type = "button";
    listenButton.id = "speak-document-translation";
    listenButton.disabled = !result.translated_text;
    group.appendChild(listenButton);

    if (result.notice) {
        createResultCard(group, "Translation notice", result.notice);
    }
    container.appendChild(group);

    currentDocumentTranslation = {
        text: result.translated_text || "",
        language: result.target_language || "en"
    };
    listenButton.addEventListener("click", async () => {
        if (!currentDocumentTranslation?.text) return;
        const summaryButton = getElement("speak-document-summary");
        if (translationIsSpeaking) {
            stopSpeaking();
            translationIsSpeaking = false;
            listenButton.textContent = "🔊 Listen to translation";
            showProcessingStatus("Translation playback stopped.");
            return;
        }
        if (summaryIsSpeaking) {
            stopSpeaking();
            summaryIsSpeaking = false;
            if (summaryButton) summaryButton.textContent = "🔊 Listen to summary";
        }
        translationIsSpeaking = true;
        listenButton.textContent = "⏹ Stop translation";
        try {
            await speakText(currentDocumentTranslation.text, currentDocumentTranslation.language);
            showProcessingStatus("Translation playback completed.");
        } catch (error) {
            showError(error.message || "Unable to play the translated text.");
        } finally {
            translationIsSpeaking = false;
            listenButton.textContent = "🔊 Listen to translation";
        }
    });
}

function renderDocumentSummary(result) {
    const container = getElement("document-summary-results");
    if (!container) return;
    container.replaceChildren();

    const card = document.createElement("section");
    card.className = "result-card document-summary-card";
    card.appendChild(createText("h3", `Your simple document summary (${result.target_language || "English"})`));

    const summaryContent = document.createElement("div");
    summaryContent.className = "medical-summary-content";
    const lines = String(result.summary_text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    let bulletList = null;

    lines.forEach((line) => {
        if (line.startsWith("•")) {
            if (!bulletList) {
                bulletList = document.createElement("ul");
                bulletList.className = "medical-summary-list";
                summaryContent.appendChild(bulletList);
            }
            bulletList.appendChild(createText("li", line.replace(/^•\s*/, "")));
        } else {
            bulletList = null;
            summaryContent.appendChild(createText("p", line));
        }
    });

    card.appendChild(summaryContent);
    if (result.notice) card.appendChild(createText("p", result.notice, "document-summary-notice"));
    container.appendChild(card);

    currentDocumentSummary = {
        text: result.summary_text || "",
        language: result.target_language || "en"
    };
    const speakButton = getElement("speak-document-summary");
    if (speakButton) {
        speakButton.disabled = !currentDocumentSummary.text;
        speakButton.textContent = "🔊 Listen to summary";
    }
}

async function runAction(buttonId, statusMessage, action) {
    const button = getElement(buttonId);

    if (button.disabled) return;

    clearError();

    button.disabled = true;
    const originalLabel = button.textContent;
    button.textContent = "Please wait...";

    try {
        const documentId = getCurrentDocumentId();

        showProcessingStatus(statusMessage);

        const result = await action(documentId);

        // Avoid displaying results if the user switched documents mid-request.
        if (getSelectedDocumentId() !== documentId) {
            return;
        }

        return result;
    } catch (error) {
        showError(error.message);
        showProcessingStatus("The requested operation could not be completed.");
        return null;
    } finally {
        button.disabled = false;
        button.textContent = originalLabel;
    }
}

function resetDocumentProcessing() {
    if (summaryIsSpeaking || translationIsSpeaking) {
        stopSpeaking();
    }
    summaryIsSpeaking = false;
    translationIsSpeaking = false;
    currentDocumentSummary = null;
    currentDocumentTranslation = null;
    getElement("translation-results")?.replaceChildren();
    getElement("document-summary-results")?.replaceChildren();
    const speakButton = getElement("speak-document-summary");
    if (speakButton) {
        speakButton.disabled = true;
        speakButton.textContent = "🔊 Listen to summary";
    }
}

function initializeProcessingButtons() {
    const processButton = getElement("process-document");
    if (!processButton || processButton.dataset.initialized === "true") return;
    processButton.dataset.initialized = "true";

    processButton.addEventListener("click", async () => {
        resetDocumentProcessing();
        getElement("processing-results").replaceChildren();
        getElement("analysis-results").replaceChildren();
        const result = await runAction(
            "process-document",
            "Extracting document text...",
            (documentId) => processDocument(documentId)
        );

        if (result) {
            renderProcessingResult(result);
            currentDocumentSummary = null;
            getElement("document-summary-results")?.replaceChildren();
            const speakButton = getElement("speak-document-summary");
            if (speakButton) speakButton.disabled = true;
            showProcessingStatus("Text extraction completed. You can now create a concise summary.");
        }
    });

    getElement("analyze-document").addEventListener("click", async () => {
        getElement("analysis-results").replaceChildren();
        const result = await runAction(
            "analyze-document",
            "Checking the extracted text for medical information...",
            analyzeDocument
        );

        if (result) {
            renderAnalysisResult(result);
            showProcessingStatus("Text analysis completed.");
        }
    });

    getElement("simplify-document").addEventListener("click", async () => {
        const result = await runAction(
            "simplify-document",
            "Preparing readable text and explanations...",
            simplifyDocument
        );

        if (result) {
            renderSimplificationResult(result);
            showProcessingStatus("Readable text is ready.");
        }
    });

    getElement("summarize-document")?.addEventListener("click", async () => {
        const language = getElement("translation-language")?.value || "en";
        const button = getElement("summarize-document");
        if (button) button.disabled = true;
        try {
            const documentId = getCurrentDocumentId();
            showProcessingStatus("Preparing a concise document summary...");
            const result = await summarizeDocument(documentId, language);
            if (getSelectedDocumentId() !== documentId) return;
            renderDocumentSummary(result);
            showProcessingStatus("Document summary is ready. You can listen to it below.");
        } catch (error) {
            showError(error.message || "Unable to summarize this document.");
            showProcessingStatus("Summary could not be created.");
        } finally {
            if (button) button.disabled = false;
        }
    });

    getElement("speak-document-summary")?.addEventListener("click", async () => {
        const button = getElement("speak-document-summary");
        if (!currentDocumentSummary?.text) return;
        if (summaryIsSpeaking) {
            stopSpeaking();
            summaryIsSpeaking = false;
            button.textContent = "🔊 Listen to summary";
            showProcessingStatus("Speech stopped.");
            return;
        }
        if (translationIsSpeaking) {
            stopSpeaking();
            translationIsSpeaking = false;
            const translationButton = getElement("speak-document-translation");
            if (translationButton) translationButton.textContent = "🔊 Listen to translation";
        }
        summaryIsSpeaking = true;
        button.textContent = "⏹ Stop speaking";
        try {
            await speakText(currentDocumentSummary.text, currentDocumentSummary.language);
            showProcessingStatus("Summary playback completed.");
        } catch (error) {
            showError(error.message || "Unable to play the summary.");
        } finally {
            summaryIsSpeaking = false;
            button.textContent = "🔊 Listen to summary";
        }
    });

    getElement("translate-document").addEventListener("click", async () => {
        const language = getElement("translation-language").value;

        if (!["en", "te", "hi", "ta", "ml"].includes(language)) {
            showError("Please select a supported language.");
            return;
        }

        const result = await runAction(
            "translate-document",
            "Requesting translation...",
            (documentId) => translateDocument(documentId, language)
        );

        if (result) {
            renderTranslationResult(result);
            showProcessingStatus("Translation request completed. You can listen to the translated text below.");
        }
    });

    document.addEventListener("careconnect:language-changed", (event) => {
        const language = event.detail?.language || "en";
        const selector = getElement("translation-language");
        if (selector && [...selector.options].some((option) => option.value === language)) {
            selector.value = language;
        }
        if (!document.getElementById("page-documents")?.classList.contains("hidden") &&
            currentDocumentSummary && getSelectedDocumentId()) {
            if (summaryIsSpeaking || translationIsSpeaking) stopSpeaking();
            summaryIsSpeaking = false;
            translationIsSpeaking = false;
            getElement("summarize-document")?.click();
        }
    });
}

export function initializeDocumentProcessing() {
    const processButton = getElement("process-document");
    if (!processButton) return;
    if (processButton.dataset.resetListener !== "true") {
        processButton.dataset.resetListener = "true";
        document.addEventListener("careconnect:document-changed", resetDocumentProcessing);
    }
    initializeProcessingButtons();
}