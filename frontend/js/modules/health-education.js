
import { getHealthEducation } from "../services/recommendation-service.js";

const $ = (id) => document.getElementById(id);
let hasLoadedEducation = false;

const educationLabels = {
    en: {
        notice: "Health education information is shown in the selected language where a reviewed translation is available.",
        fallback: "Some items are shown in their original language because a reviewed translation is not available.",
        pending: "Some translated items are pending language review.",
        error: "Unable to load health education.",
        empty: "No information is available for this topic yet.",
        loading: "Loading health education...",
        keyPoints: "Key points",
        seekHelp: "When to seek medical help",
        sources: "Information sources",
        workerSubmission: "Healthcare-worker submission · Admin-reviewed for publication; not clinical certification.",
        originalLanguage: "Original content language"
    },
    te: {
        notice: "సమీక్షించిన అనువాదం అందుబాటులో ఉన్న చోట ఆరోగ్య విద్యా సమాచారం ఎంచుకున్న భాషలో చూపబడుతుంది.",
        fallback: "సమీక్షించిన అనువాదం లేని కొన్ని అంశాలు వాటి అసలు భాషలో చూపబడతాయి.",
        pending: "కొన్ని అనువదించిన అంశాలు భాషా సమీక్ష కోసం వేచి ఉన్నాయి.",
        error: "ఆరోగ్య విద్యా సమాచారాన్ని లోడ్ చేయలేకపోయాము.",
        empty: "ఈ అంశానికి ప్రస్తుతం సమాచారం అందుబాటులో లేదు.",
        loading: "ఆరోగ్య విద్యా సమాచారం లోడ్ అవుతోంది...",
        keyPoints: "ముఖ్యమైన విషయాలు",
        seekHelp: "వైద్య సహాయం ఎప్పుడు పొందాలి",
        sources: "సమాచార వనరులు",
        workerSubmission: "ఆరోగ్య కార్యకర్త సమర్పించిన సమాచారం · ప్రచురణ కోసం నిర్వాహక సమీక్ష మాత్రమే; వైద్య ధృవీకరణ కాదు.",
        originalLanguage: "అసలు కంటెంట్ భాష"
    },
    hi: {
        notice: "जहाँ समीक्षा किया हुआ अनुवाद उपलब्ध है, वहाँ स्वास्थ्य शिक्षा चुनी हुई भाषा में दिखाई जाती है।",
        fallback: "कुछ सामग्री समीक्षा किया हुआ अनुवाद उपलब्ध न होने के कारण मूल भाषा में दिखाई गई है।",
        pending: "कुछ अनुवादित सामग्री भाषा समीक्षा की प्रतीक्षा में है।",
        error: "स्वास्थ्य शिक्षा की जानकारी लोड नहीं हो सकी।",
        empty: "इस विषय के लिए अभी जानकारी उपलब्ध नहीं है।",
        loading: "स्वास्थ्य शिक्षा की जानकारी लोड हो रही है...",
        keyPoints: "मुख्य बातें",
        seekHelp: "चिकित्सा सहायता कब लें",
        sources: "जानकारी के स्रोत",
        workerSubmission: "स्वास्थ्यकर्मी द्वारा भेजी गई सामग्री · केवल प्रकाशन के लिए व्यवस्थापक समीक्षा; चिकित्सकीय प्रमाणन नहीं।",
        originalLanguage: "मूल सामग्री की भाषा"
    }
};

function makeElement(tag, text, className = "") {
    const node = document.createElement(tag);
    node.textContent = text;

    if (className) node.className = className;

    return node;
}

function renderEducation(records) {
    const container = $("education-results");
    const language = $("education-language").value;
    const labels = educationLabels[language] || educationLabels.en;

    container.replaceChildren();
    const hasFallback = records.some(
        (record) => record.translation_review_status === "not_available"
    );
    const hasPendingReview = records.some(
        (record) => record.translation_review_status === "pending_review"
    );

    if (hasFallback) {
        container.appendChild(makeElement("p", labels.fallback, "content-language-notice"));
    }
    if (hasPendingReview) {
        container.appendChild(makeElement("p", labels.pending, "content-language-notice"));
    }

    if (!records.length) {
        container.appendChild(makeElement("p", labels.empty, "empty-state"));
        return;
    }

    records.forEach((record) => {
        const card = makeElement("article", "", "knowledge-card");
        card.appendChild(makeElement("h2", record.title));
        if (record.content_origin === "healthcare_worker_submission") {
            card.appendChild(makeElement("p", labels.workerSubmission, "content-language-notice"));
            if (record.language && record.language !== language) {
                card.appendChild(makeElement("p", `${labels.originalLanguage}: ${record.language.toUpperCase()}.`, "content-language-notice"));
            }
        }
        card.appendChild(makeElement("p", record.summary));

        card.appendChild(makeElement("h3", labels.keyPoints));

        const points = document.createElement("ul");

        record.key_points.forEach((point) => {
            points.appendChild(makeElement("li", point));
        });

        card.appendChild(points);

        card.appendChild(makeElement("h3", labels.seekHelp));

        const warningList = document.createElement("ul");

        record.seek_help.forEach((warning) => {
            warningList.appendChild(makeElement("li", warning));
        });

        card.appendChild(warningList);

        card.appendChild(makeElement("h3", labels.sources));

        const source = document.createElement("a");
        source.href = record.source.url;
        source.target = "_blank";
        source.rel = "noopener noreferrer";
        source.textContent = record.source.title;

        card.appendChild(source);
        container.appendChild(card);
    });
}

async function loadEducation() {
    const container = $("education-results");
    container.textContent = (educationLabels[$("education-language")?.value || "en"] || educationLabels.en).loading;

    const category = $("education-category").value;

    try {
        const records = await getHealthEducation(category,  $("education-language").value);
        hasLoadedEducation = true;
        renderEducation(records);
    } catch (error) {
        container.textContent =
            error.message || "Unable to load health education.";
    }
}

export function initializeHealthEducation() {
    const button = $("load-education");
    const language = $("education-language");

    if (!button || button.dataset.initialized === "true") return;

    button.dataset.initialized = "true";

    button.addEventListener("click", loadEducation);

    language?.addEventListener("change", () => {
        if (hasLoadedEducation) loadEducation();
    });

    document.addEventListener("careconnect:language-changed", (event) => {
        const selected = event.detail?.language || "en";
        if (language && [...language.options].some((option) => option.value === selected)) {
            language.value = selected;
        }
        if (!document.getElementById("page-education")?.classList.contains("hidden") && hasLoadedEducation) {
            loadEducation();
        }
    });
}
