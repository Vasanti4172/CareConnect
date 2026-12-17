import { getEmergencyInformation } from "../services/emergency-service.js";

const $ = (id) => document.getElementById(id);

const emergencyLabels = {
    en: {
        call: "Call emergency services",
        callNumber: "Call",
        contacts: "Emergency contacts",
        steps: "What to do in an emergency",
        notice: "Emergency information is provided for awareness. Follow instructions from emergency professionals.",
        sources: "Information sources",
        error: "Unable to load emergency information.",
        publicFallback: "Additional emergency contacts will appear here when available."
    },
    te: {
        call: "అత్యవసర సేవలకు కాల్ చేయండి",
        callNumber: "కాల్ చేయండి",
        contacts: "అత్యవసర సంప్రదింపు నంబర్లు",
        steps: "అత్యవసర పరిస్థితిలో ఏమి చేయాలి",
        notice: "అత్యవసర సమాచారం అవగాహన కోసం అందించబడింది. అత్యవసర సేవల సిబ్బంది సూచనలను పాటించండి.",
        sources: "సమాచార వనరులు",
        error: "అత్యవసర సమాచారాన్ని లోడ్ చేయలేకపోయాము.",
        publicFallback: "అదనపు అత్యవసర సంప్రదింపు నంబర్లు అందుబాటులో ఉన్నప్పుడు ఇక్కడ కనిపిస్తాయి."
    },
    ta: {
        call: "அவசர சேவைகளை அழைக்கவும்",
        contacts: "அவசர தொடர்புகள்",
        callNumber: "அழைக்கவும்",
        steps: "அவசரநிலையில் என்ன செய்ய வேண்டும்",
        notice: "அவசரத் தகவல் விழிப்புணர்வுக்காக மட்டுமே.",
        sources: "தகவல் ஆதாரங்கள்",
        error: "அவசரத் தகவலை ஏற்ற முடியவில்லை.",
        publicFallback: "கூடுதல் அவசரத் தொடர்புகள் கிடைக்கும்போது இங்கே காட்டப்படும்."
    },
    ml: {
        call: "അടിയന്തര സേവനങ്ങളെ വിളിക്കുക",
        contacts: "അടിയന്തര ബന്ധപ്പെടൽ നമ്പറുകൾ",
        callNumber: "വിളിക്കുക",
        steps: "അടിയന്തര സാഹചര്യത്തിൽ ചെയ്യേണ്ടത്",
        notice: "അടിയന്തര വിവരം ബോധവൽക്കരണത്തിനായി മാത്രം.",
        sources: "വിവര ഉറവിടങ്ങൾ",
        error: "അടിയന്തര വിവരം ലോഡ് ചെയ്യാനായില്ല.",
        publicFallback: "കൂടുതൽ അടിയന്തര നമ്പറുകൾ ലഭ്യമാകുമ്പോൾ ഇവിടെ കാണിക്കും."
    },
    hi: {
        call: "आपातकालीन सेवाओं को कॉल करें",
        contacts: "आपातकालीन संपर्क नंबर",
        callNumber: "कॉल करें",
        steps: "आपात स्थिति में क्या करें",
        notice: "आपातकालीन जानकारी जागरूकता के लिए दी गई है। आपातकालीन सेवा कर्मचारियों के निर्देशों का पालन करें।",
        sources: "जानकारी के स्रोत",
        error: "आपातकालीन जानकारी लोड नहीं हो सकी।",
        publicFallback: "उपलब्ध होने पर अतिरिक्त आपातकालीन संपर्क यहाँ दिखाई देंगे।"
    }
};

let information = null;

function element(tag, text, className = "") {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
}

function normalizeDigits(number) {
    return String(number ?? "").replace(/\D/g, "");
}

function createCallLink(number, label, className = "secondary-button") {
    const link = document.createElement("a");
    link.href = `tel:${String(number ?? "").replace(/[^+\d]/g, "")}`;
    link.className = className;
    link.textContent = `${label} ${number}`;
    return link;
}

function deduplicateContacts(contacts, { exclude112 = true } = {}) {
    const seen = new Set();
    const result = [];

    for (const contact of contacts || []) {
        if (!contact || !contact.number) continue;

        const digits = normalizeDigits(contact.number);
        if (exclude112 && digits === "112") continue;

        const key = `${digits || String(contact.number).trim()}|${String(contact.name || "").trim().toLowerCase()}`;
        if (seen.has(key)) continue;

        seen.add(key);
        result.push(contact);
    }

    return result;
}

function renderContactCard(contact, labels, primary = false) {
    const card = element(
        "article",
        undefined,
        primary ? "emergency-info-card emergency-primary-contact" : "emergency-info-card"
    );

    card.appendChild(element("h3", contact.name || "Emergency service"));
    card.appendChild(element("p", contact.number, "emergency-number"));
    if (contact.description) {
        card.appendChild(element("p", contact.description));
    }
    if (contact.availability_note) {
        card.appendChild(element("p", contact.availability_note, "emergency-availability"));
    }
    card.appendChild(
        createCallLink(
            contact.number,
            labels.callNumber,
            primary ? "emergency-contact-button" : "secondary-button"
        )
    );

    return card;
}

function renderEmergency() {
    const container = $("emergency-results");
    const language = $("emergency-language")?.value || "en";
    const labels = emergencyLabels[language] || emergencyLabels.en;

    container.replaceChildren();

    if (!information) {
        container.appendChild(element("p", labels.error, "empty-state"));
        return;
    }

    const translationNotice = information.translation_review_status === "pending_review"
        ? "Translated emergency information: pending language review."
        : information.translation_review_status === "english_fallback_not_translated"
            ? "Emergency details are shown in English because a reviewed translation is not available. Call 112 for immediate danger."
            : labels.notice;

    container.appendChild(
        element("p", translationNotice, "content-language-notice")
    );

    const dashboard = element("div", undefined, "emergency-dashboard-grid");

    const contactsSection = element("section", undefined, "emergency-panel");
    contactsSection.appendChild(element("h2", labels.contacts));
    const contactsGrid = element("div", undefined, "emergency-contact-grid");

    const rawContacts = [
        ...(information.primary_emergency_number ? [information.primary_emergency_number] : []),
        ...(information.additional_contacts || [])
    ];
    // Exclude 112 because the top emergency card already provides a single Call 112 action
    const uniqueContacts = deduplicateContacts(rawContacts, { exclude112: true });

    uniqueContacts.forEach((contact, index) => {
        contactsGrid.appendChild(renderContactCard(contact, labels, false));
    });

    contactsSection.appendChild(contactsGrid);

    const stepsSection = element("section", undefined, "emergency-panel");
    stepsSection.appendChild(element("h2", labels.steps));
    const stepsGrid = element("div", undefined, "emergency-steps-grid");

    (information.emergency_steps || []).forEach((step) => {
        const card = element("article", undefined, "emergency-info-card emergency-step-card");
        card.appendChild(element("h3", step.title || "Emergency guidance"));

        const list = document.createElement("ul");
        (step.instructions || []).forEach((instruction) => {
            list.appendChild(element("li", instruction));
        });

        card.appendChild(list);
        stepsGrid.appendChild(card);
    });

    stepsSection.appendChild(stepsGrid);
    dashboard.append(contactsSection, stepsSection);
    container.appendChild(dashboard);

    container.appendChild(
        element("p", information.safety_notice || labels.notice, "content-language-notice")
    );

    const sources = element("section", undefined, "emergency-sources");
    sources.appendChild(element("h3", labels.sources));

    (information.sources || []).forEach((source) => {
        if (!source.url) return;
        const link = document.createElement("a");
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = source.title || source.url;
        sources.appendChild(link);
    });

    container.appendChild(sources);
}

async function loadEmergency() {
    const container = $("emergency-results");
    const language = $("emergency-language")?.value || "en";
    const labels = emergencyLabels[language] || emergencyLabels.en;
    container.textContent = "Loading emergency information...";

    try {
        information = await getEmergencyInformation(language);
        renderEmergency();
    } catch (error) {
        container.textContent = error.message || labels.error;
    }
}

export function initializeEmergency() {
    const language = $("emergency-language");

    if (!language || language.dataset.initialized === "true") return;

    language.dataset.initialized = "true";
    language.addEventListener("change", loadEmergency);
    loadEmergency();

    document.addEventListener("careconnect:language-changed", (event) => {
        const selected = event.detail?.language || "en";
        if ([...language.options].some((option) => option.value === selected)) {
            language.value = selected;
        }
        if (!document.getElementById("page-emergency")?.classList.contains("hidden")) {
            loadEmergency();
        }
    });
}

export function initializePublicEmergency() {
    const container = $("auth-emergency-results");
    if (!container || container.dataset.initialized === "true") return;
    container.dataset.initialized = "true";

    const loadPublicEmergency = async (language = "en") => {
        const labels = emergencyLabels[language] || emergencyLabels.en;
        try {
            const data = await getEmergencyInformation(language);
            container.replaceChildren();

            const rawContacts = [
                ...(data?.primary_emergency_number ? [data.primary_emergency_number] : []),
                ...(data?.additional_contacts || [])
            ];
            // The static Call 112 action above is the only 112 action on this page.
            const secondaryContacts = deduplicateContacts(rawContacts, { exclude112: true });

            if (!secondaryContacts.length) {
                container.append(element("p", labels.publicFallback, "field-help"));
            } else {
                secondaryContacts.forEach((contact) => {
                    const item = element("div", undefined, "emergency-contact-item");
                    const info = element("div", undefined, "emergency-contact-meta");
                    info.append(
                        element("strong", contact.name || "Emergency helpline"),
                        element("span", contact.number, "emergency-contact-number")
                    );
                    if (contact.description) {
                        info.append(element("p", contact.description, "field-help"));
                    }
                    item.append(
                        info,
                        createCallLink(contact.number, labels.callNumber, "secondary-button")
                    );
                    container.append(item);
                });
            }

            container.append(
                element(
                    "p",
                    data?.safety_notice || labels.notice,
                    "field-help"
                )
            );
        } catch {
            container.replaceChildren(
                element(
                    "p",
                    language === "te"
                        ? "అదనపు అత్యవసర సంప్రదింపు వివరాలు లోడ్ కాలేదు. తక్షణ ప్రమాదంలో పైన ఉన్న 112కు కాల్ చేయండి."
                        : language === "hi"
                            ? "अतिरिक्त आपातकालीन संपर्क लोड नहीं हो सके। तत्काल खतरे में ऊपर दिए गए 112 पर कॉल करें।"
                            : "Additional emergency contacts could not be loaded. Use Call 112 above for immediate danger.",
                    "field-help"
                )
            );
        }
    };

    loadPublicEmergency($("auth-language-select")?.value || "en");

    document.addEventListener("careconnect:language-changed", (event) => {
        const language = event.detail?.language || "en";
        if (!document.getElementById("auth-screen")?.classList.contains("hidden")) {
            loadPublicEmergency(language);
        }
    });
}
