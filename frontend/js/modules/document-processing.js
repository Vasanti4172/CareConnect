import {
    processDocument,
    analyzeDocument,
    simplifyDocument,
    translateDocument,
    summarizeDocument
} from "../services/document-service.js";
import { getSelectedDocumentId } from "./documents.js";
import { speakText, stopSpeaking } from "../services/languageService.js";

const LANGUAGE_LABELS = {
    en: "English",
    te: "Telugu",
    hi: "Hindi",
    ta: "Tamil",
    ml: "Malayalam"
};

let activeAudio = null; // { text, language, mode }
let isPlayingAudio = false;

const $ = (id) => document.getElementById(id);

function requireSelectedDocumentId() {
    const docId = getSelectedDocumentId();
    if (!docId) {
        throw new Error("Please open a document first.");
    }
    return docId;
}

function setStatus(message) {
    const statusEl = $("document-status");
    if (statusEl) {
        statusEl.textContent = message || "";
    }
}

function showError(message) {
    const errEl = $("app-error");
    if (!errEl) return;
    errEl.textContent = message;
    errEl.classList.remove("hidden");
}

function clearError() {
    const errEl = $("app-error");
    if (!errEl) return;
    errEl.textContent = "";
    errEl.classList.add("hidden");
}

function createEl(tag, text = "", className = "") {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
}

function resetAudioButtons() {
    const summaryBtn = $("speak-document-summary");
    if (summaryBtn) {
        summaryBtn.textContent = "🔊 Listen to summary";
    }
    const transBtn = $("speak-document-translation");
    if (transBtn) {
        transBtn.textContent = "🔊 Listen to translation";
    }
}

function stopPlayback() {
    if (isPlayingAudio) {
        stopSpeaking();
    }
    isPlayingAudio = false;
    resetAudioButtons();
}

function clearAllResultSlots() {
    $("processing-results")?.replaceChildren();
    $("analysis-results")?.replaceChildren();
    $("document-summary-results")?.replaceChildren();
    $("translation-results")?.replaceChildren();
}

function getFocusedContainer() {
    clearAllResultSlots();
    let container = $("doc-focused-output");
    if (!container) {
        container = document.createElement("div");
        container.id = "doc-focused-output";
        container.className = "doc-focus-output";
        const workspace = $("document-workspace");
        const statusEl = $("document-status");
        if (workspace && statusEl && statusEl.parentElement === workspace) {
            statusEl.after(container);
        } else {
            workspace?.appendChild(container);
        }
    }
    container.replaceChildren();
    return container;
}

function appendSectionCard(container, title, bodyNodeOrText, subtitle = "") {
    const card = document.createElement("section");
    card.className = "result-card doc-focus-card";
    card.appendChild(createEl("h3", title));
    if (subtitle) {
        card.appendChild(createEl("p", subtitle, "doc-focus-meta"));
    }
    if (typeof bodyNodeOrText === "string") {
        card.appendChild(createEl("p", bodyNodeOrText, "doc-focus-copy"));
    } else if (bodyNodeOrText) {
        card.appendChild(bodyNodeOrText);
    }
    container.appendChild(card);
    return card;
}

function renderExtractedText(result) {
    const container = getFocusedContainer();
    const rawText = (result.extracted_text || "").trim();
    const textBlock = createEl(
        "div",
        rawText || "No readable text could be extracted from this file.",
        "medical-text-output"
    );
    const meta = [
        result.status ? `Status: ${result.status}` : "",
        result.extraction_method ? `Source: ${result.extraction_method}` : ""
    ].filter(Boolean).join(" · ");

    appendSectionCard(container, "Extracted Text", textBlock, meta);
    if (result.notice) {
        appendSectionCard(container, "Note", result.notice);
    }
}

function renderIdentifiedDetails(result) {
    const container = getFocusedContainer();
    const categories = [
        ["Medicines", result.medicine_candidates],
        ["Dosage / Strength", result.dosage_candidates],
        ["Frequency", result.frequency_candidates],
        ["Duration", result.duration_candidates],
        ["Dates", result.date_candidates],
        ["Medical Terms", result.medical_term_candidates]
    ];

    const populated = categories.filter(
        ([, list]) => Array.isArray(list) && list.length > 0
    );

    if (!populated.length) {
        appendSectionCard(
            container,
            "Identified Medical Details",
            "No specific medicine, dosage, schedule, or date items were detected."
        );
        return;
    }

    populated.forEach(([heading, items]) => {
        const ul = document.createElement("ul");
        items.forEach((item) => ul.appendChild(createEl("li", String(item))));
        appendSectionCard(container, heading, ul);
    });

    if (result.notice) {
        appendSectionCard(container, "Note", result.notice);
    }
}

function renderSimplifiedText(result) {
    const container = getFocusedContainer();
    const readable = (result.readable_text || "").trim();
    appendSectionCard(
        container,
        "Simplified Text",
        createEl("div", readable || "No simplified text available.", "medical-text-output")
    );

    const terms = Array.isArray(result.term_explanations) ? result.term_explanations : [];
    if (terms.length > 0) {
        const ul = document.createElement("ul");
        terms.forEach((entry) => {
            const label = entry && typeof entry === "object"
                ? Object.entries(entry).map(([k, v]) => `${k}: ${String(v)}`).join(" — ")
                : String(entry);
            ul.appendChild(createEl("li", label));
        });
        appendSectionCard(container, "Term Meanings", ul);
    }

    if (result.notice) {
        appendSectionCard(container, "Note", result.notice);
    }
}

function buildFormattedLines(rawText) {
    const wrapper = document.createElement("div");
    const lines = String(rawText || "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

    if (!lines.length) {
        wrapper.appendChild(createEl("p", "No summary content available.", "doc-focus-copy"));
        return wrapper;
    }

    let currentList = null;
    lines.forEach((line) => {
        if (/^[•\-*]\s+/.test(line)) {
            if (!currentList) {
                currentList = document.createElement("ul");
                wrapper.appendChild(currentList);
            }
            currentList.appendChild(createEl("li", line.replace(/^[•\-*]\s+/, "")));
        } else {
            currentList = null;
            wrapper.appendChild(createEl("p", line, "doc-focus-copy"));
        }
    });

    return wrapper;
}

function renderSummary(result) {
    const container = getFocusedContainer();
    const langCode = result.target_language || "en";
    const langName = LANGUAGE_LABELS[langCode] || langCode;

    appendSectionCard(
        container,
        `Concise Summary (${langName})`,
        buildFormattedLines(result.summary_text)
    );

    if (result.notice) {
        appendSectionCard(container, "Note", result.notice);
    }

    activeAudio = {
        text: result.summary_text || "",
        language: langCode,
        mode: "summary"
    };

    const speakBtn = $("speak-document-summary");
    if (speakBtn) {
        speakBtn.disabled = !activeAudio.text;
        speakBtn.textContent = "🔊 Listen to summary";
    }
}

function renderTranslation(result) {
    const container = getFocusedContainer();
    const langCode = result.target_language || "en";
    const langName = LANGUAGE_LABELS[langCode] || langCode;

    const card = appendSectionCard(
        container,
        `Translated Text (${langName})`,
        createEl("div", result.translated_text || "No translation returned.", "medical-text-output")
    );

    const listenBtn = createEl("button", "🔊 Listen to translation", "secondary-button");
    listenBtn.type = "button";
    listenBtn.id = "speak-document-translation";
    listenBtn.disabled = !result.translated_text;
    listenBtn.addEventListener("click", () => handleAudioToggle("translation", listenBtn));
    card.appendChild(listenBtn);

    if (result.notice) {
        appendSectionCard(container, "Note", result.notice);
    }

    activeAudio = {
        text: result.translated_text || "",
        language: langCode,
        mode: "translation"
    };
}

async function handleAudioToggle(mode, buttonEl) {
    if (!activeAudio || activeAudio.mode !== mode || !activeAudio.text) return;

    if (isPlayingAudio) {
        stopPlayback();
        setStatus("Playback stopped.");
        return;
    }

    isPlayingAudio = true;
    const labelBefore = buttonEl.textContent;
    buttonEl.textContent = "⏹ Stop";

    try {
        await speakText(activeAudio.text, activeAudio.language);
        setStatus("Playback completed.");
    } catch (error) {
        showError(error.message || "Unable to play audio.");
    } finally {
        isPlayingAudio = false;
        buttonEl.textContent = labelBefore;
    }
}

async function runDocumentStep(buttonId, workingMsg, doneMsg, requestFn) {
    const btn = $(buttonId);
    if (!btn || btn.disabled) return null;

    clearError();
    stopPlayback();

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Please wait...";
    setStatus(workingMsg);

    try {
        const docId = requireSelectedDocumentId();
        const response = await requestFn(docId);

        if (getSelectedDocumentId() !== docId) {
            return null;
        }

        setStatus(doneMsg);
        return response;
    } catch (error) {
        showError(error.message || "Could not process document.");
        setStatus("Action could not be completed.");
        return null;
    } finally {
        btn.disabled = false;
        btn.textContent = originalText;
    }
}

function resetDocumentState() {
    stopPlayback();
    activeAudio = null;
    const speakSummary = $("speak-document-summary");
    if (speakSummary) {
        speakSummary.disabled = true;
        speakSummary.textContent = "🔊 Listen to summary";
    }
    $("doc-focused-output")?.remove();
    clearAllResultSlots();
}

export function initializeDocumentProcessing() {
    const processBtn = $("process-document");
    if (!processBtn) return;

    if (processBtn.dataset.resetBound !== "true") {
        processBtn.dataset.resetBound = "true";
        document.addEventListener("careconnect:document-changed", resetDocumentState);
    }

    if (processBtn.dataset.initialized === "true") return;
    processBtn.dataset.initialized = "true";

    processBtn.addEventListener("click", async () => {
        const result = await runDocumentStep(
            "process-document",
            "Extracting document text...",
            "Text extracted.",
            (id) => processDocument(id)
        );
        if (result) renderExtractedText(result);
    });

    $("analyze-document")?.addEventListener("click", async () => {
        const result = await runDocumentStep(
            "analyze-document",
            "Identifying key medical details...",
            "Medical details identified.",
            (id) => analyzeDocument(id)
        );
        if (result) renderIdentifiedDetails(result);
    });

    $("simplify-document")?.addEventListener("click", async () => {
        const result = await runDocumentStep(
            "simplify-document",
            "Simplifying document text...",
            "Simplified text ready.",
            (id) => simplifyDocument(id)
        );
        if (result) renderSimplifiedText(result);
    });

    $("summarize-document")?.addEventListener("click", async () => {
        const targetLang = $("translation-language")?.value || "en";
        const result = await runDocumentStep(
            "summarize-document",
            "Creating concise summary...",
            "Summary ready.",
            (id) => summarizeDocument(id, targetLang)
        );
        if (result) renderSummary(result);
    });

    $("speak-document-summary")?.addEventListener("click", (event) => {
        handleAudioToggle("summary", event.currentTarget);
    });

    $("translate-document")?.addEventListener("click", async () => {
        const targetLang = $("translation-language")?.value || "en";
        const result = await runDocumentStep(
            "translate-document",
            "Translating document text...",
            "Translation ready.",
            (id) => translateDocument(id, targetLang)
        );
        if (result) renderTranslation(result);
    });
}