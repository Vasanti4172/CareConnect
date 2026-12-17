from app.services.health_education_service import (
    get_health_education,
)


REASONS = {
    "maternal_health": {
        "en": "You selected pregnancy and maternal health information.",
        "te": "మీరు గర్భధారణ మరియు తల్లి ఆరోగ్య సమాచారాన్ని ఎంచుకున్నారు.",
        "hi": "आपने गर्भावस्था और मातृ स्वास्थ्य की जानकारी चुनी है.",
    },
    "child_health": {
        "en": "You selected information about babies and children's health.",
        "te": "మీరు శిశువులు మరియు పిల్లల ఆరోగ్య సమాచారాన్ని ఎంచుకున్నారు.",
        "hi": "आपने शिशुओं और बच्चों के स्वास्थ्य की जानकारी चुनी है.",
    },
    "elderly_care": {
        "en": "You selected health and safety information for older adults.",
        "te": "మీరు వృద్ధుల ఆరోగ్యం మరియు భద్రతకు సంబంధించిన సమాచారాన్ని ఎంచుకున్నారు.",
        "hi": "आपने बुजुर्गों के स्वास्थ्य और सुरक्षा की जानकारी चुनी है.",
    },
}


NOTICES = {
    "en": (
        "These suggestions are based only on the topics you selected. "
        "They are educational suggestions, not medical advice or a diagnosis."
    ),
    "te": (
        "ఈ సూచనలు మీరు ఎంచుకున్న అంశాల ఆధారంగా మాత్రమే ఇవ్వబడ్డాయి. "
        "ఇవి విద్యా సంబంధిత సూచనలు మాత్రమే; వైద్య సలహా లేదా వ్యాధి నిర్ధారణ కావు."
    ),
    "hi": (
        "ये सुझाव केवल आपके चुने हुए विषयों पर आधारित हैं। "
        "ये शैक्षिक सुझाव हैं, चिकित्सा सलाह या निदान नहीं।"
    ),
}


def generate_recommendations(
    topics: list[str],
    language: str = "en",
) -> dict:

    education_items = get_health_education(
        language=language
    )

    selected_topics = set(topics)
    recommendations = []

    for item in education_items:
        category = item.get("category")

        if category not in selected_topics:
            continue

        recommendations.append({
            "content_id": item["id"],
            "category": category,
            "title": item["title"],
            "reason": REASONS[category][language],
        })

    return {
        "recommendations": recommendations,
        "notice": NOTICES[language],
    }