
import json
import re
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any


KNOWLEDGE_BASE_DIR = (
    Path(__file__).resolve().parents[1]
    / "data"
    / "knowledge_base"
)

LANGUAGES = {"en", "te", "hi"}

# Only explicitly reviewed translations are eligible for normal responses.
APPROVED_TRANSLATION_STATUSES = {
    "en": {"not_required", "approved"},
    "te": {"approved"},
    "hi": {"approved"},
}

STOP_WORDS = {
    "en": {
        "a", "an", "the", "is", "are", "was", "were", "what",
        "why", "how", "when", "where", "which", "can", "could",
        "should", "would", "do", "does", "did", "my", "me",
        "i", "we", "you", "they", "it", "to", "for", "of",
        "in", "on", "and", "or", "with", "about", "please",
        "tell", "explain", "help",
    },
    "te": {
        "ఏమిటి", "ఏమి", "ఎలా", "ఎందుకు", "ఎప్పుడు",
        "నా", "నాకు", "మరియు", "కోసం", "గురించి",
    },
    "hi": {
        "क्या", "कैसे", "क्यों", "कब", "मुझे", "मेरा",
        "और", "के", "की", "का", "है", "हैं", "में",
        "से", "लिए", "बताएं", "बताइए",
    },
}

# Expand common expressions into related search terms.
ALIASES = {
    "en": {
        "loose motion": ["diarrhoea", "diarrhea", "loose stools"],
        "loose motions": ["diarrhoea", "diarrhea", "loose stools"],
        "stomach upset": ["diarrhoea", "vomiting"],
        "motions": ["diarrhoea", "diarrhea"],
        "vomiting": ["vomit", "nausea"],
        "throwing up": ["vomiting", "vomit"],
        "high temperature": ["fever"],
        "mosquito bites": ["mosquito", "dengue", "malaria"],
        "drinking water": ["safe water", "clean water"],
        "hand hygiene": ["handwashing", "washing hands"],
        "vaccines": ["vaccination", "immunization"],
        "pregnancy checkup": ["antenatal care", "maternal health"],
    },
    "te": {
        "విరేచనాలు": ["diarrhoea", "diarrhea", "loose stools"],
        "జ్వరం": ["fever", "high temperature"],
        "వాంతులు": ["vomiting", "vomit"],
        "దోమలు": ["mosquito", "dengue", "malaria"],
        "తాగునీరు": ["safe water", "drinking water"],
        "చేతులు కడుక్కోవడం": ["handwashing", "hand hygiene"],
        "టీకాలు": ["vaccination", "immunization"],
        "గర్భధారణ": ["pregnancy", "antenatal care"],
    },
    "hi": {
        "दस्त": ["diarrhoea", "diarrhea", "loose stools"],
        "बुखार": ["fever", "high temperature"],
        "उल्टी": ["vomiting", "vomit"],
        "मच्छर": ["mosquito", "dengue", "malaria"],
        "पीने का पानी": ["safe water", "drinking water"],
        "हाथ धोना": ["handwashing", "hand hygiene"],
        "टीकाकरण": ["vaccination", "immunization"],
        "गर्भावस्था": ["pregnancy", "antenatal care"],
    },
}


def _load_json(filename: str) -> list[dict]:
    file_path = KNOWLEDGE_BASE_DIR / filename

    if not file_path.exists():
        raise FileNotFoundError(
            f"Knowledge-base file is missing: {filename}"
        )

    with file_path.open("r", encoding="utf-8") as file:
        data = json.load(file)

    if not isinstance(data, list):
        raise ValueError(
            f"Knowledge-base file must contain a JSON list: {filename}"
        )

    return data


def _is_published(item: dict) -> bool:
    clinically_approved = (
        item.get("review_status") == "approved"
        and bool(item.get("reviewed_at"))
    )

    source_based = (
        item.get("publication_status") == "source_based_educational"
        and item.get("source_verified") is True
        and bool(item.get("source_checked_at"))
    )

    return item.get("published") is True and (
        clinically_approved or source_based
    )


def _translation_is_approved(item: dict, language: str) -> bool:
    if language not in LANGUAGES:
        return False

    statuses = item.get("translation_review_status") or {}
    status = statuses.get(language, "not_specified")

    return status in APPROVED_TRANSLATION_STATUSES[language]



def _matches_language(item: dict, language: str) -> bool:
    if language not in LANGUAGES:
        return False

    def has_text(field: str) -> bool:
        value = item.get(field)

        if isinstance(value, dict):
            selected = value.get(language)
            return bool(selected)

        if isinstance(value, str):
            return bool(value.strip())

        return False

    # FAQs must have both the question and answer.
    if item.get("question") is not None:
        return has_text("question") and has_text("answer")

    # Health guidance should have a localized title and summary.
    if item.get("title") is not None:
        return has_text("title") and has_text("summary")

    # Symptom records must have at least one meaningful localized field.
    return any(
        has_text(field)
        for field in ("title", "description", "summary", "action")
    )


def _localized(value: Any, language: str):
    if isinstance(value, dict):
        return value.get(language, "")
    return value


def _normalize_sources(item: dict) -> list[dict]:
    raw_sources = item.get("sources") or item.get("source") or []

    if isinstance(raw_sources, (str, dict)):
        raw_sources = [raw_sources]

    normalized = []

    for source in raw_sources:
        if isinstance(source, list):
            for entry in source:
                if isinstance(entry, str):
                    normalized.append({"title": entry, "url": None})
                elif isinstance(entry, dict):
                    normalized.append({
                        "title": entry.get("title")
                        or entry.get("name")
                        or "Reference source",
                        "url": entry.get("url"),
                    })

        elif isinstance(source, str):
            normalized.append({
                "title": source,
                "url": None,
            })

        elif isinstance(source, dict):
            normalized.append({
                "title": source.get("title")
                or source.get("name")
                or "Reference source",
                "url": source.get("url"),
            })

    return normalized


def _localize(item: dict, language: str) -> dict:
    localized = dict(item)

    for field in (
        "title",
        "summary",
        "question",
        "answer",
        "action",
        "description",
    ):
        if field in item:
            localized[field] = _localized(item[field], language)

    for field in ("warning_signs", "key_points"):
        value = item.get(field)

        if isinstance(value, dict):
            localized[field] = value.get(language, [])
        elif value is None:
            localized[field] = []

    localized["sources"] = _normalize_sources(item)

    statuses = item.get("translation_review_status") or {}
    localized["translation_status"] = statuses.get(
        language, "not_specified"
    )

    
    CONTENT_NOTICES = {
        "en": (
            "Source-based educational information. "
            "Not a diagnosis or personalized medical advice."
        ),
        "te": (
            "ఇది ఆధారాలపై రూపొందించిన ఆరోగ్య అవగాహన సమాచారం. "
            "ఇది వ్యాధి నిర్ధారణ లేదా వ్యక్తిగత వైద్య సలహా కాదు. "
            "ముఖ్యమైన వైద్య సూచనల కోసం అర్హత కలిగిన వైద్య నిపుణుడిని సంప్రదించండి."
        ),
        "hi": (
            "यह स्रोत-आधारित स्वास्थ्य जागरूकता जानकारी है। "
            "यह बीमारी का निदान या व्यक्तिगत चिकित्सा सलाह नहीं है। "
            "महत्वपूर्ण चिकित्सा निर्देशों के लिए योग्य स्वास्थ्य विशेषज्ञ से संपर्क करें।"
        ),
    }

    localized["content_notice"] = CONTENT_NOTICES.get(
        language,
        CONTENT_NOTICES["en"]
    )


    return localized


def _unavailable(message: str, language: str, **extra) -> dict:
    return {
        "status": "unavailable",
        "message": message,
        "language": language,
        "items": [],
        **extra,
    }


def _get_text(value: Any, language: str) -> list[str]:
    if isinstance(value, str):
        return [value]

    if isinstance(value, dict):
        selected = value.get(language)
        return [selected] if isinstance(selected, str) else []

    if isinstance(value, list):
        result = []
        for entry in value:
            if isinstance(entry, str):
                result.append(entry)
            elif isinstance(entry, dict):
                selected = entry.get(language)
                if isinstance(selected, str):
                    result.append(selected)
        return result

    return []


def _searchable_text(item: dict, language: str) -> dict[str, str]:
    fields = {
        "keywords": item.get("keywords", []),
        "topic": item.get("topic", ""),
        "title": item.get("title", {}),
        "question": item.get("question", {}),
        "summary": item.get("summary", {}),
        "answer": item.get("answer", {}),
        "description": item.get("description", {}),
        "action": item.get("action", {}),
        "key_points": item.get("key_points", {}),
        "warning_signs": item.get("warning_signs", {}),
    }

    result = {}

    for field, value in fields.items():
        if field == "keywords":
            if isinstance(value, list):
                result[field] = " ".join(str(v) for v in value)
            else:
                result[field] = str(value)

        elif field == "topic":
            result[field] = str(value)

        else:
            result[field] = " ".join(_get_text(value, language))

    return result


def _tokens(text: str, language: str) -> set[str]:
    tokens = set(re.findall(r"[^\W_]+", text.casefold(), flags=re.UNICODE))
    return tokens - STOP_WORDS.get(language, set())


def _expand_query(query: str, language: str) -> str:
    expanded = query.casefold()

    for phrase, alternatives in ALIASES.get(language, {}).items():
        if phrase.casefold() in expanded:
            expanded += " " + " ".join(alternatives)

    return expanded


def _similarity(query_token: str, candidate_tokens: set[str]) -> float:
    if query_token in candidate_tokens:
        return 1.0

    best = 0.0

    for candidate in candidate_tokens:
        if len(query_token) < 4 or len(candidate) < 4:
            continue

        score = SequenceMatcher(
            None, query_token, candidate
        ).ratio()

        best = max(best, score)

    return best


def _score_item(
    query: str,
    item: dict,
    language: str,
) -> float:
    expanded_query = _expand_query(query, language)
    query_tokens = _tokens(expanded_query, language)

    if not query_tokens:
        return 0.0

    fields = _searchable_text(item, language)

    weights = {
        "keywords": 4.0,
        "topic": 3.0,
        "title": 3.0,
        "question": 3.0,
        "summary": 1.5,
        "answer": 1.0,
        "description": 1.0,
        "action": 0.8,
        "key_points": 0.8,
        "warning_signs": 0.8,
    }

    total_score = 0.0
    matched_tokens = 0

    for field, content in fields.items():
        candidate_tokens = _tokens(content, language)

        if not candidate_tokens:
            continue

        field_score = 0.0

        for token in query_tokens:
            similarity = _similarity(token, candidate_tokens)

            if similarity >= 0.84:
                field_score += similarity
                matched_tokens += 1

        total_score += min(
            field_score * weights[field],
            weights[field] * 3,
        )

    # Reward exact multi-word phrase matches.
    searchable_all = " ".join(fields.values()).casefold()

    if query.casefold().strip() in searchable_all:
        total_score += 4.0

    # Normalize so longer queries do not automatically dominate.
    return total_score / max(len(query_tokens), 1)


def _rank_items(
    query: str,
    items: list[dict],
    language: str,
    minimum_score: float = 1.0,
    limit: int = 5,
) -> list[dict]:
    ranked = []

    for item in items:
        if not _is_published(item):
            continue

        if not _matches_language(item, language):
            continue

        score = _score_item(query, item, language)

        if score >= minimum_score:
            result = dict(item)
            result["_relevance_score"] = round(score, 2)
            ranked.append(result)

    ranked.sort(
        key=lambda entry: entry["_relevance_score"],
        reverse=True,
    )

    return ranked[:limit]


def get_chatbot_knowledge(
    query: str,
    language: str,
    limit: int = 3,
) -> list[dict]:
    if language not in LANGUAGES or not query.strip():
        return []

    # Expand Telugu/Hindi expressions into English search terms.
    expanded_query = _expand_query(query, language)

    files = (
        ("faqs.json", "faq"),
        ("symptoms.json", "symptom"),
        ("health_guidance.json", "guidance"),
    )

    all_items = []

    for filename, knowledge_type in files:
        for item in _load_json(filename):
            entry = dict(item)
            entry["_knowledge_type"] = knowledge_type
            all_items.append(entry)

    # Search approved English source content.
    # Groq will formulate the answer in the requested language.
    return _rank_items(
        query=expanded_query,
        items=all_items,
        language="en",
        minimum_score=1.0,
        limit=limit,
    )

def get_symptom_guidance(topic: str, language: str) -> dict:
    if language not in LANGUAGES:
        return _unavailable("Unsupported language.", language, topic=topic)

    items = _load_json("symptoms.json")

    if topic:
        query = topic.strip()
        matching = _rank_items(
            query, items, language, minimum_score=0.8, limit=20
        )
    else:
        matching = [
            item for item in items
            if _is_published(item) and _matches_language(item, language)
        ]

    if not matching:
        return _unavailable(
            "No source-verified information is currently available "
            "for this topic and language.",
            language,
            topic=topic,
        )

    return {
        "status": "available",
        "topic": topic or "all",
        "language": language,
        "items": [_localize(item, language) for item in matching],
        "notice": (
            "General health-awareness information only. "
            "It does not diagnose a condition or replace "
            "professional medical care."
        ),
    }


def get_health_guidance(language: str) -> dict:
    if language not in LANGUAGES:
        return _unavailable("Unsupported language.", language)

    items = _load_json("health_guidance.json")

    available = [
        item for item in items
        if _is_published(item) and _matches_language(item, language)
    ]

    if not available:
        return _unavailable(
            "No source-based health guidance is currently available "
            "in this language.",
            language,
        )

    return {
        "status": "available",
        "language": language,
        "items": [_localize(item, language) for item in available],
        "notice": (
            "General educational information only. "
            "Not a diagnosis or personalized medical advice."
        ),
    }


def search_faqs(query: str, language: str) -> dict:
    if language not in LANGUAGES:
        return _unavailable("Unsupported language.", language, query=query)

    if not query.strip():
        return _unavailable(
            "Please enter a question to search.",
            language,
            query=query,
        )

    items = _load_json("faqs.json")

    matching = _rank_items(
        query=query,
        items=items,
        language=language,
        minimum_score=1.0,
        limit=5,
    )

    if not matching:
        return _unavailable(
            "We do not have a source-verified answer for this "
            "question yet. Please ask a qualified healthcare "
            "professional.",
            language,
            query=query,
        )

    return {
        "status": "available",
        "query": query,
        "language": language,
        "items": [_localize(item, language) for item in matching],
        "notice": (
            "General health education only. "
            "Not diagnosis or personalized treatment."
        ),
    }
