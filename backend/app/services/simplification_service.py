
import re


MEDICAL_GLOSSARY = {
    "hypertension": "High blood pressure",
    "hypotension": "Low blood pressure",
    "diabetes": "A condition in which blood sugar levels are too high",
    "anemia": "A condition in which the blood has a low level of healthy red blood cells or hemoglobin",
    "anaemia": "A condition in which the blood has a low level of healthy red blood cells or hemoglobin",
    "inflammation": "The body's response to irritation, injury or infection",
    "infection": "A condition caused by germs entering and multiplying in the body",
    "fracture": "A break or crack in a bone",
    "edema": "Swelling caused by fluid buildup in body tissues",
    "oedema": "Swelling caused by fluid buildup in body tissues",
    "oral": "Taken or given through the mouth",
    "topical": "Applied to the skin or a specific body area",
    "intravenous": "Given directly into a vein",
}


def simplify_medical_text(text: str) -> dict:
    if not text or not text.strip():
        return {
            "readable_text": "",
            "term_explanations": [],
            "notice": "No readable text is available to simplify.",
        }

    # Preserve the original wording. Only normalize excessive
    # whitespace and separate long paragraphs into readable lines.
    normalized = re.sub(r"[ \t]+", " ", text)
    normalized = re.sub(r"\n{3,}", "\n\n", normalized).strip()

    sentences = re.split(r"(?<=[.!?])\s+", normalized)

    readable_text = "\n\n".join(
        sentence.strip()
        for sentence in sentences
        if sentence.strip()
    )

    explanations = []
    seen = set()
    lower_text = normalized.lower()

    for term, explanation in MEDICAL_GLOSSARY.items():
        if re.search(
            rf"(?<![a-z]){re.escape(term)}(?![a-z])",
            lower_text,
        ):
            if term not in seen:
                seen.add(term)
                explanations.append({
                    "term": term,
                    "meaning": explanation,
                })

    return {
        "readable_text": readable_text,
        "term_explanations": explanations,
        "notice": (
            "This is a readability aid, not a medical interpretation. "
            "The original wording is retained. Confirm medical terms "
            "and instructions with a qualified healthcare professional."
        ),
    }
