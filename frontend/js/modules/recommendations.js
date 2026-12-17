
import { getRecommendations } from "../services/recommendation-service.js";

const $ = (id) => document.getElementById(id);
let hasLoadedRecommendations = false;

const labels = {
    en: {
        select: "Please select at least one topic.",
        notice: "These are educational suggestions based on your selected interests. They are not a diagnosis or treatment plan.",
        error: "Unable to load recommendations.",
        empty: "No recommendations are available for the selected topics."
    },
    te: {
        select: "దయచేసి కనీసం ఒక అంశాన్ని ఎంచుకోండి.",
        notice: "మీరు ఎంచుకున్న ఆసక్తుల ఆధారంగా ఈ విద్యా సూచనలు ఇవ్వబడ్డాయి. ఇవి వ్యాధి నిర్ధారణ లేదా చికిత్స ప్రణాళిక కావు.",
        error: "సూచనలను లోడ్ చేయలేకపోయాము.",
        empty: "ఎంచుకున్న అంశాలకు సూచనలు అందుబాటులో లేవు."
    },
    hi: {
        select: "कृपया कम से कम एक विषय चुनें।",
        notice: "ये सुझाव आपके चुने हुए विषयों पर आधारित शैक्षिक जानकारी हैं। ये निदान या उपचार योजना नहीं हैं।",
        error: "सुझाव लोड नहीं हो सके।",
        empty: "चुने गए विषयों के लिए कोई सुझाव उपलब्ध नहीं है।"
    }
};

function makeElement(tag, text, className = "") {
    const node = document.createElement(tag);
    node.textContent = text;

    if (className) node.className = className;

    return node;
}

function renderRecommendations(data) {
    const container = $("recommendation-results");
    const language = $("recommendation-language").value;
    const words = labels[language] || labels.en;

    container.replaceChildren();
    container.appendChild(makeElement("p", words.notice, "content-language-notice"));

    const recommendations = Array.isArray(data?.recommendations)
        ? data.recommendations
        : [];

    if (!recommendations.length) {
        container.appendChild(makeElement("p", words.empty, "empty-state"));
        return;
    }

    recommendations.forEach((item) => {
        const card = makeElement("article", "", "knowledge-card");
        card.appendChild(makeElement("h3", item.title));
        card.appendChild(makeElement("p", item.reason));

        const buttonLabel = language === "te"
            ? "అంశాన్ని చూడండి"
            : language === "hi"
                ? "विषय देखें"
                : "Explore topic";

        const openButton = makeElement("button", buttonLabel, "secondary-button");
        openButton.type = "button";
        openButton.addEventListener("click", () => {
            const category = item.category;
            const selectedLanguage = $("recommendation-language").value;

            $("education-category").value = category;
            $("education-language").value = selectedLanguage;

            const educationNavButton = document.querySelector(
                '.nav-link[data-page="education"]'
            );

            if (!educationNavButton) {
                $("recommendation-results").textContent =
                    selectedLanguage === "te"
                        ? "ఆరోగ్య విద్యా పేజీని తెరవలేకపోయాము."
                        : selectedLanguage === "hi"
                            ? "स्वास्थ्य शिक्षा पृष्ठ नहीं खुल सका।"
                            : "Unable to open the Health Education page.";
                return;
            }

            educationNavButton.click();
            $("load-education").click();
        });

        card.appendChild(openButton);
        container.appendChild(card);
    });
}

async function loadRecommendations() {
    const container = $("recommendation-results");
    const language = $("recommendation-language").value;
    const words = labels[language] || labels.en;

    const topics = Array.from(
        document.querySelectorAll(
            'input[name="recommendation-topic"]:checked'
        )
    ).map((input) => input.value);

    if (!topics.length) {
        container.textContent = words.select;
        return;
    }

    container.textContent = language === "te" ? "సిఫార్సులు లోడ్ అవుతున్నాయి..." :
        language === "hi" ? "सुझाव लोड हो रहे हैं..." : "Loading recommendations...";

    try {
        const data = await getRecommendations(topics, $("recommendation-language").value);
        hasLoadedRecommendations = true;
        renderRecommendations(data);
    } catch (error) {
        container.textContent =
            error.message || words.error;
    }
}

export function initializeRecommendations() {
    const button = $("get-recommendations");

    if (!button || button.dataset.initialized === "true") return;

    button.dataset.initialized = "true";
    button.addEventListener("click", loadRecommendations);

    document.addEventListener("careconnect:language-changed", (event) => {
        const selected = event.detail?.language || "en";
        const languageSelect = $("recommendation-language");
        if (languageSelect && [...languageSelect.options].some((option) => option.value === selected)) {
            languageSelect.value = selected;
        }
        if (!document.getElementById("page-recommendations")?.classList.contains("hidden") &&
            (hasLoadedRecommendations || document.querySelectorAll('input[name="recommendation-topic"]:checked').length)) {
            loadRecommendations();
        }
    });
}
