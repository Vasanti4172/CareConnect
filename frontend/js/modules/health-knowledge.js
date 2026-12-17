
import {
    getSymptoms,
    getHealthGuidance,
    searchFAQs
} from "../services/health-service.js";

import {
    speakText,
    listenVoice,
    stopSpeaking,
    stopListening
} from "../services/languageService.js";

// =====================================================
// DOM ELEMENTS
// =====================================================

const symptomButton = document.getElementById("search-symptoms");
const symptomMicButton = document.getElementById("symptom-mic-button");
const symptomResults = document.getElementById("symptom-results");
const symptomTopic = document.getElementById("symptom-topic");
const symptomLanguage = document.getElementById("symptom-language");

const guidanceButton = document.getElementById("load-health-guidance");
const guidanceResults = document.getElementById("health-guidance-results");
const guidanceLanguage = document.getElementById("guidance-language");

const faqButton = document.getElementById("search-faqs");
const faqResults = document.getElementById("faq-results");
const faqQuery = document.getElementById("faq-query");
const faqLanguage = document.getElementById("faq-language");
const faqMicButton = document.getElementById("faq-mic-button");

const symptomSuggestionsContainer = document.getElementById("symptom-suggestions");
const faqSuggestionsContainer = document.getElementById("faq-suggestions");

// =====================================================
// STATE
// =====================================================

let activeSpeechButton = null;
let isFAQListening = false;
let isSymptomListening = false;

const SAFETY_NOTICE =
    "General health-awareness information only. It is not a diagnosis or a substitute for advice from a qualified healthcare professional.";

// =====================================================
// MULTILINGUAL SYMPTOM SUGGESTIONS
// =====================================================

const symptomSuggestions = {
    en: [
        ["Fever", "fever"],
        ["Cough", "cough"],
        ["Headache", "headache"],
        ["Diarrhoea", "diarrhoea"],
        ["Vomiting", "vomiting"],
        ["Dehydration", "dehydration"],
        ["Dengue", "dengue"],
        ["Malaria", "malaria"],
        ["Common cold", "cold"],
        ["Heat illness", "heat illness"]
    ],

    te: [
        ["జ్వరం", "జ్వరం"],
        ["దగ్గు", "దగ్గు"],
        ["తలనొప్పి", "తలనొప్పి"],
        ["విరేచనాలు", "విరేచనాలు"],
        ["వాంతులు", "వాంతులు"],
        ["నీటి లోపం", "నీటి లోపం"],
        ["డెంగ్యూ", "డెంగ్యూ"],
        ["మలేరియా", "మలేరియా"],
        ["జలుబు", "జలుబు"],
        ["వడదెబ్బ", "వడదెబ్బ"]
    ],

    hi: [
        ["बुखार", "बुखार"],
        ["खांसी", "खांसी"],
        ["सिरदर्द", "सिरदर्द"],
        ["दस्त", "दस्त"],
        ["उल्टी", "उल्टी"],
        ["पानी की कमी", "पानी की कमी"],
        ["डेंगू", "डेंगू"],
        ["मलेरिया", "मलेरिया"],
        ["सर्दी", "सर्दी"],
        ["लू", "लू"]
    ]
};

// =====================================================
// MULTILINGUAL FAQ SUGGESTIONS
// =====================================================

const faqSuggestions = {
    en: [
        { label: "Fever", query: "fever" },
        { label: "Diarrhoea", query: "diarrhoea" },
        { label: "Cough and TB", query: "tuberculosis" },
        { label: "Diabetes", query: "diabetes" },
        { label: "Blood pressure", query: "blood pressure" },
        { label: "Pregnancy care", query: "pregnancy checkup" },
        { label: "Breastfeeding", query: "breastfeeding" },
        { label: "Child vaccination", query: "vaccination" },
        { label: "Dengue and malaria", query: "dengue" },
        { label: "Dehydration and ORS", query: "dehydration" },
        { label: "Safe drinking water", query: "safe water" }
    ],

    te: [
        { label: "జ్వరం", query: "జ్వరం" },
        { label: "విరేచనాలు", query: "విరేచనాలు" },
        { label: "దగ్గు మరియు క్షయ", query: "క్షయ" },
        { label: "మధుమేహం", query: "మధుమేహం" },
        { label: "రక్తపోటు", query: "రక్తపోటు" },
        { label: "గర్భిణీ సంరక్షణ", query: "గర్భధారణ" },
        { label: "తల్లిపాలు", query: "తల్లిపాలు" },
        { label: "పిల్లలకు టీకాలు", query: "టీకాలు" },
        { label: "డెంగ్యూ మరియు మలేరియా", query: "డెంగ్యూ" },
        { label: "నీటి లోపం మరియు ORS", query: "నీటి లోపం" },
        { label: "సురక్షితమైన తాగునీరు", query: "తాగునీరు" }
    ],

    hi: [
        { label: "बुखार", query: "बुखार" },
        { label: "दस्त", query: "दस्त" },
        { label: "खांसी और टीबी", query: "टीबी" },
        { label: "मधुमेह", query: "मधुमेह" },
        { label: "उच्च रक्तचाप", query: "उच्च रक्तचाप" },
        { label: "गर्भावस्था की देखभाल", query: "गर्भावस्था" },
        { label: "स्तनपान", query: "स्तनपान" },
        { label: "बच्चों का टीकाकरण", query: "टीकाकरण" },
        { label: "डेंगू और मलेरिया", query: "डेंगू" },
        { label: "पानी की कमी और ORS", query: "पानी की कमी" },
        { label: "सुरक्षित पीने का पानी", query: "पीने का पानी" }
    ]
};

// =====================================================
// GENERAL HELPERS
// =====================================================

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined && text !== null) {
        element.textContent = String(text);
    }

    return element;
}

function showMessage(container, message, type = "info") {
    if (!container) return;

    container.replaceChildren(
        createElement("div", `alert ${type}`, message)
    );
}

function getResultArray(data) {
    if (Array.isArray(data)) return data;

    if (!data || typeof data !== "object") return [];

    return [
        data.results,
        data.items,
        data.symptoms,
        data.faqs,
        data.entries
    ].find(Array.isArray) || [];
}

// =====================================================
// LANGUAGE-SAFE CONTENT HANDLING
// =====================================================

function localizedValue(value, language) {
    if (typeof value === "string") {
        return value.trim();
    }

    if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value)
    ) {
        const selected = value[language];

        return typeof selected === "string"
            ? selected.trim()
            : "";
    }

    return "";
}

function getItemTitle(item, language) {
    return (
        localizedValue(item.title, language) ||
        localizedValue(item.name, language) ||
        localizedValue(item.question, language) ||
        localizedValue(item.topic, language) ||
        localizedValue(item.symptom, language) ||
        "Health information"
    );
}

function getItemDescription(item, language) {
    return (
        localizedValue(item.summary, language) ||
        localizedValue(item.description, language) ||
        localizedValue(item.answer, language) ||
        localizedValue(item.content, language) ||
        localizedValue(item.information, language) ||
        localizedValue(item.text, language) ||
        localizedValue(item.details, language)
    );
}

function getLocalizedList(value, language) {
    let selected = value;

    if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value)
    ) {
        selected = value[language];
    }

    if (!Array.isArray(selected)) return [];

    return selected.filter(
        entry => typeof entry === "string" && entry.trim()
    );
}

// =====================================================
// SPEECH CONTROLS
// =====================================================

function resetSpeechButton(button) {
    if (!button) return;

    button.textContent = "🔊 Listen";
    button.setAttribute("aria-label", "Listen to this answer");
    button.title = "Listen";
}

function stopActiveSpeech() {
    if (!activeSpeechButton) return;

    const previousButton = activeSpeechButton;

    activeSpeechButton = null;
    stopSpeaking();
    resetSpeechButton(previousButton);
}

function addSpeakButton(card, text, language) {
    if (!text?.trim()) return;

    const controls = createElement("div", "voice-controls");

    const speakerButton = createElement(
        "button",
        "voice-button",
        "🔊 Listen"
    );

    speakerButton.type = "button";
    speakerButton.setAttribute(
        "aria-label",
        "Listen to this answer"
    );
    speakerButton.title = "Listen";

    speakerButton.addEventListener("click", async () => {
        if (activeSpeechButton === speakerButton) {
            stopActiveSpeech();
            return;
        }

        stopActiveSpeech();

        activeSpeechButton = speakerButton;

        speakerButton.textContent = "■ Stop";
        speakerButton.setAttribute("aria-label", "Stop playback");
        speakerButton.title = "Stop";

        try {
            await speakText(text, language);
        } catch (error) {
            if (activeSpeechButton === speakerButton) {
                activeSpeechButton = null;
            }

            resetSpeechButton(speakerButton);

            alert(
                error.message ||
                "Speech playback is unavailable."
            );
        } finally {
            if (activeSpeechButton === speakerButton) {
                activeSpeechButton = null;
                resetSpeechButton(speakerButton);
            }
        }
    });

    controls.appendChild(speakerButton);
    card.appendChild(controls);
}

// =====================================================
// SOURCE RENDERING
// =====================================================

function addSources(card, item) {
    const sources = item.sources || item.source || [];

    const normalizedSources = Array.isArray(sources)
        ? sources
        : [sources];

    const validSources = normalizedSources.filter(
        source => source !== null && source !== undefined
    );

    if (!validSources.length) return;

    card.appendChild(
        createElement(
            "p",
            "knowledge-source-heading",
            "Sources"
        )
    );

    const list = createElement(
        "ul",
        "knowledge-source-list"
    );

    validSources.forEach(source => {
        const title = typeof source === "string"
            ? source
            : source.title || source.name || "Reference source";

        const url = typeof source === "object"
            ? source.url
            : null;

        const listItem = document.createElement("li");

        if (
            typeof url === "string" &&
            /^https?:\/\//i.test(url)
        ) {
            const link = document.createElement("a");

            link.href = url;
            link.textContent = title;
            link.target = "_blank";
            link.rel = "noopener noreferrer";

            listItem.appendChild(link);
        } else {
            listItem.textContent = title;
        }

        list.appendChild(listItem);
    });

    card.appendChild(list);
}

// =====================================================
// KEY POINTS AND WARNING SIGNS
// =====================================================

function addKeyPoints(card, points) {
    if (!points.length) return;

    const list = createElement(
        "ul",
        "knowledge-key-points"
    );

    points.forEach(point => {
        list.appendChild(
            createElement("li", "", point)
        );
    });

    card.appendChild(list);
}

function addWarningSigns(card, warnings) {
    if (!warnings.length) return;

    card.appendChild(
        createElement("h4", "", "Warning signs")
    );

    const list = createElement(
        "ul",
        "knowledge-key-points"
    );

    warnings.forEach(warning => {
        list.appendChild(
            createElement("li", "", warning)
        );
    });

    card.appendChild(list);
}

// =====================================================
// MAIN CONTENT RENDERER
// =====================================================

function renderItems(
    container,
    data,
    emptyMessage,
    language,
    accordion = false
) {
    if (!container) return;

    container.replaceChildren();

    const items = getResultArray(data);

    if (!items.length) {
        showMessage(
            container,
            data?.message ||
            data?.detail ||
            emptyMessage
        );
        return;
    }

    let renderedCount = 0;

    items.forEach(item => {
        if (!item || typeof item !== "object") return;

        const title = getItemTitle(item, language);
        const description = getItemDescription(item, language);

        const keyPoints = getLocalizedList(
            item.key_points,
            language
        );

        const warningSigns = getLocalizedList(
            item.warning_signs,
            language
        );

        const card = accordion
            ? createElement(
                "details",
                "knowledge-card knowledge-faq-item"
            )
            : createElement(
                "article",
                "knowledge-card"
            );

        if (accordion) {
            card.appendChild(
                createElement(
                    "summary",
                    "knowledge-faq-question",
                    title
                )
            );
        } else {
            card.appendChild(
                createElement(
                    "h3",
                    "knowledge-card-title",
                    title
                )
            );
        }

        const content = accordion
            ? createElement("div", "knowledge-faq-answer")
            : card;

        if (description) {
            content.appendChild(
                createElement(
                    "p",
                    "knowledge-card-description",
                    description
                )
            );
        }

        addKeyPoints(content, keyPoints);

        if (!accordion) {
            addWarningSigns(content, warningSigns);

            const action = localizedValue(
                item.action,
                language
            );

            if (action) {
                content.appendChild(
                    createElement("h4", "", "What to do")
                );

                content.appendChild(
                    createElement(
                        "p",
                        "knowledge-card-description",
                        action
                    )
                );
            }
        }

        if (item.population === "children") {
            content.appendChild(
                createElement(
                    "p",
                    "knowledge-review-date",
                    "This information is specifically about children."
                )
            );
        }

        const contentNotice = localizedValue(
            item.content_notice,
            language
        );

        if (contentNotice) {
            content.appendChild(
                createElement(
                    "p",
                    "knowledge-review-date",
                    contentNotice
                )
            );
        }

        const translationStatus = localizedValue(
            item.translation_status,
            language
        );

        if (translationStatus === "pending") {
            content.appendChild(
                createElement(
                    "p",
                    "knowledge-review-date",
                    "Translation status: pending language review."
                )
            );
        }

        addSources(content, item);

        const speechText = [
            title,
            description,
            ...keyPoints,
            ...warningSigns,
            localizedValue(item.action, language)
        ]
            .filter(Boolean)
            .join(". ");

        if (speechText) {
            addSpeakButton(
                content,
                speechText,
                language
            );
        }

        if (accordion) {
            card.appendChild(content);
        }

        container.appendChild(card);
        renderedCount++;
    });

    if (!renderedCount) {
        showMessage(container, emptyMessage);
        return;
    }

    container.appendChild(
        createElement(
            "p",
            "health-safety-notice",
            data?.notice || SAFETY_NOTICE
        )
    );
}

// =====================================================
// SYMPTOM SUGGESTIONS
// =====================================================

function renderSymptomSuggestions() {
    if (!symptomSuggestionsContainer) return;

    const language = symptomLanguage?.value || "en";

    const suggestions =
        symptomSuggestions[language] ||
        symptomSuggestions.en;

    symptomSuggestionsContainer.replaceChildren();

    suggestions.forEach(([label, query]) => {
        const button = createElement(
            "button",
            "symptom-suggestion-chip",
            label
        );

        button.type = "button";

        button.addEventListener("click", () => {
            if (symptomTopic) {
                symptomTopic.value = query;
                symptomTopic.focus();
            }
        });

        symptomSuggestionsContainer.appendChild(button);
    });
}

// =====================================================
// FAQ SUGGESTIONS
// =====================================================

function renderFaqSuggestions() {
    if (!faqSuggestionsContainer || !faqQuery) return;

    const language = faqLanguage?.value || "en";

    const suggestions =
        faqSuggestions[language] ||
        faqSuggestions.en;

    faqSuggestionsContainer.replaceChildren();

    suggestions.forEach(({ label, query }) => {
        const button = createElement(
            "button",
            "faq-suggestion-chip",
            label
        );

        button.type = "button";

        button.addEventListener("click", () => {
            faqQuery.value = query;
            faqQuery.focus();
        });

        faqSuggestionsContainer.appendChild(button);
    });
}

// =====================================================
// LOAD SYMPTOMS
// =====================================================

async function loadSymptoms() {
    if (!symptomResults || !symptomButton) return;

    const topic = symptomTopic?.value?.trim() || "";

    if (!topic) {
        showMessage(
            symptomResults,
            "Enter a symptom or select a common topic."
        );
        return;
    }

    const language = symptomLanguage?.value || "en";

    symptomButton.disabled = true;
    symptomResults.setAttribute("aria-busy", "true");

    showMessage(
        symptomResults,
        "Loading symptom information..."
    );

    try {
        const data = await getSymptoms(language, topic);

        renderItems(
            symptomResults,
            data,
            "No symptom information is currently available in this language.",
            language
        );

    } catch (error) {
        showMessage(
            symptomResults,
            error.message ||
            "Unable to load symptom information.",
            "error"
        );
    } finally {
        symptomButton.disabled = false;
        symptomResults.setAttribute("aria-busy", "false");
    }
}

// =====================================================
// SYMPTOM VOICE INPUT
// =====================================================

async function captureSymptomQuery() {
    if (!symptomMicButton || !symptomTopic) return;

    if (isSymptomListening) {
        symptomMicButton.textContent = "Stopping...";
        try {
            await stopListening();
        } catch (error) {
            console.error("Unable to stop symptom voice input:", error);
        }
        return;
    }

    stopActiveSpeech();
    isSymptomListening = true;
    symptomMicButton.textContent = "■ Stop";
    symptomMicButton.setAttribute("aria-label", "Stop voice input");

    try {
        const language = symptomLanguage?.value || "en";
        const transcript = await listenVoice(language);
        const text = typeof transcript === "string"
            ? transcript
            : transcript?.text || "";

        if (text.trim()) {
            symptomTopic.value = text.trim().slice(0, 60);
            showMessage(symptomResults, "Voice captured. Review the symptom and press Search.");
        }
    } catch (error) {
        showMessage(
            symptomResults,
            error.message || "Unable to recognize speech.",
            "error"
        );
    } finally {
        isSymptomListening = false;
        symptomMicButton.textContent = "🎙 Speak your question";
        symptomMicButton.setAttribute("aria-label", "Start voice input");
    }
}

// =====================================================
// LOAD HEALTH GUIDANCE
// =====================================================

async function loadHealthGuidance() {
    if (!guidanceResults || !guidanceButton) return;

    guidanceButton.disabled = true;

    showMessage(
        guidanceResults,
        "Loading health guidance..."
    );

    try {
        const language = guidanceLanguage?.value || "en";

        const data = await getHealthGuidance(language);

        renderItems(
            guidanceResults,
            data,
            "No health guidance is currently available in this language.",
            language
        );

    } catch (error) {
        showMessage(
            guidanceResults,
            error.message ||
            "Unable to load health guidance.",
            "error"
        );
    } finally {
        guidanceButton.disabled = false;
    }
}

// =====================================================
// LOAD FAQs
// =====================================================

async function loadFAQs() {
    if (!faqResults || !faqButton) return;

    const query = faqQuery?.value?.trim() || "";

    if (!query) {
        showMessage(
            faqResults,
            "Choose a common question above or type your own question."
        );
        return;
    }

    const language = faqLanguage?.value || "en";

    faqButton.disabled = true;

    showMessage(
        faqResults,
        "Searching health FAQs..."
    );

    try {
        const data = await searchFAQs(query, language);

        renderItems(
            faqResults,
            data,
            "No FAQ answer is currently available in this language.",
            language,
            true
        );

    } catch (error) {
        showMessage(
            faqResults,
            error.message ||
            "Unable to load health FAQs.",
            "error"
        );
    } finally {
        faqButton.disabled = false;
    }
}

// =====================================================
// FAQ VOICE INPUT
// =====================================================

async function captureFAQQuestion() {
    if (!faqMicButton || !faqQuery) return;

    if (isFAQListening) {
        faqMicButton.textContent = "Stopping...";

        try {
            await stopListening();
        } catch (error) {
            console.error("Unable to stop voice input:", error);
        }

        return;
    }

    stopActiveSpeech();

    isFAQListening = true;
    faqMicButton.textContent = "■ Stop";

    faqMicButton.setAttribute(
        "aria-label",
        "Stop voice input"
    );

    try {
        const language = faqLanguage?.value || "en";

        const transcript = await listenVoice(language);

        if (typeof transcript === "string" && transcript.trim()) {
            faqQuery.value = transcript.trim().slice(0, 1000);

            showMessage(
                faqResults,
                "Voice captured. Review your question and press Search."
            );
        } else if (transcript?.text) {
            faqQuery.value = transcript.text.trim().slice(0, 1000);

            showMessage(
                faqResults,
                "Voice captured. Review your question and press Search."
            );
        }

    } catch (error) {
        showMessage(
            faqResults,
            error.message ||
            "Unable to recognize speech.",
            "error"
        );
    } finally {
        isFAQListening = false;

        faqMicButton.textContent = "🎙 Speak your question";

        faqMicButton.setAttribute(
            "aria-label",
            "Start voice input"
        );
    }
}

// =====================================================
// INITIALIZATION
// =====================================================

export function initializeHealthKnowledge() {

    // -----------------------------
    // Symptoms
    // -----------------------------

    renderSymptomSuggestions();

    symptomButton?.addEventListener(
        "click",
        loadSymptoms
    );

    symptomMicButton?.addEventListener("click", captureSymptomQuery);

    symptomTopic?.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            loadSymptoms();
        }
    });

    symptomLanguage?.addEventListener("change", () => {
        renderSymptomSuggestions();
        symptomResults?.replaceChildren();
    });

    // -----------------------------
    // Health guidance
    // -----------------------------

    guidanceButton?.addEventListener(
        "click",
        loadHealthGuidance
    );

    guidanceLanguage?.addEventListener("change", () => {
        guidanceResults?.replaceChildren();
    });

    // -----------------------------
    // FAQs
    // -----------------------------

    renderFaqSuggestions();

    faqButton?.addEventListener(
        "click",
        loadFAQs
    );

    faqMicButton?.addEventListener(
        "click",
        captureFAQQuestion
    );

    faqQuery?.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            loadFAQs();
        }
    });

    faqLanguage?.addEventListener("change", () => {
        renderFaqSuggestions();
        faqResults?.replaceChildren();
    });

    // -----------------------------
    // Navigation
    // -----------------------------

    document.querySelectorAll(
        '[data-page="symptoms"], [data-go="symptoms"]'
    ).forEach(element => {
        element.addEventListener("click", renderSymptomSuggestions);
    });

    document.querySelectorAll(
        '[data-page="faqs"], [data-go="faqs"]'
    ).forEach(element => {
        element.addEventListener("click", renderFaqSuggestions);
    });

    document.addEventListener("careconnect:language-changed", (event) => {
        const language = event.detail?.language || "en";
        [symptomLanguage, guidanceLanguage, faqLanguage].forEach((selector) => {
            if (selector && [...selector.options].some((option) => option.value === language)) {
                selector.value = language;
            }
        });

        renderSymptomSuggestions();
        renderFaqSuggestions();

        if (!document.getElementById("page-symptoms")?.classList.contains("hidden") &&
            symptomTopic?.value?.trim()) {
            loadSymptoms();
        } else if (!document.getElementById("page-health")?.classList.contains("hidden") &&
            guidanceResults?.children.length) {
            loadHealthGuidance();
        } else if (!document.getElementById("page-faqs")?.classList.contains("hidden") &&
            faqQuery?.value?.trim()) {
            loadFAQs();
        }
    });
}
