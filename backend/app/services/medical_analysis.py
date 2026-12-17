
import re
from typing import Any


# These patterns identify text patterns only. They do not verify
# whether a medicine or instruction is clinically correct.

DOSAGE_PATTERN = re.compile(
    r"\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|mL|IU|units?|%)\b",
    re.IGNORECASE,
)

FREQUENCY_TERMS = [
    "once daily",
    "twice daily",
    "thrice daily",
    "once a day",
    "twice a day",
    "three times a day",
    "every morning",
    "every night",
    "before food",
    "after food",
    "before meals",
    "after meals",
    "at bedtime",
    "as needed",
    "SOS",
    "OD",
    "BD",
    "TDS",
    "QID",
]

DURATION_PATTERN = re.compile(
    r"\b(?:for\s+)?\d+\s*(?:days?|weeks?|months?)\b",
    re.IGNORECASE,
)

DATE_PATTERN = re.compile(
    r"\b(?:\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|"
    r"\d{4}[-/]\d{1,2}[-/]\d{1,2})\b"
)

# A small vocabulary for identifying common medical terms.
# This is not a diagnosis or a complete medical dictionary.
MEDICAL_TERMS = [
    "blood pressure",
    "diabetes",
    "hypertension",
    "fever",
    "cough",
    "headache",
    "infection",
    "inflammation",
    "anemia",
    "anaemia",
    "cholesterol",
    "hemoglobin",
    "haemoglobin",
    "fracture",
    "allergy",
    "asthma",
    "pain",
    "swelling",
    "vomiting",
    "diarrhea",
    "diarrhoea",
]


def _unique_case_insensitive(items: list[str]) -> list[str]:
    result = []
    seen = set()

    for item in items:
        cleaned = " ".join(item.split()).strip(" ,.;:")
        key = cleaned.casefold()

        if cleaned and key not in seen:
            seen.add(key)
            result.append(cleaned)

    return result


def analyze_medical_text(text: str) -> dict[str, Any]:
    if not text or not text.strip():
        return {
            "medicine_candidates": [],
            "dosage_candidates": [],
            "frequency_candidates": [],
            "duration_candidates": [],
            "date_candidates": [],
            "medical_term_candidates": [],
            "notice": (
                "No readable text was available for analysis. "
                "Please check the uploaded document."
            ),
        }

    lines = [line.strip() for line in text.splitlines() if line.strip()]

    dosage_candidates = DOSAGE_PATTERN.findall(text)
    duration_candidates = DURATION_PATTERN.findall(text)
    date_candidates = DATE_PATTERN.findall(text)

    frequency_candidates = []

    lower_text = text.lower()
    for term in FREQUENCY_TERMS:
        if re.search(
            rf"(?<![a-z]){re.escape(term.lower())}(?![a-z])",
            lower_text,
        ):
            frequency_candidates.append(term)

    medical_term_candidates = []
    for term in MEDICAL_TERMS:
        if re.search(
            rf"(?<![a-z]){re.escape(term)}(?![a-z])",
            lower_text,
        ):
            medical_term_candidates.append(term)

    # Heuristic only: collect nearby words from lines containing
    # dosage patterns. These are NOT verified medicine names.
    medicine_candidates = []

    for index, line in enumerate(lines):
        if DOSAGE_PATTERN.search(line):
            cleaned_line = DOSAGE_PATTERN.sub("", line)
            cleaned_line = re.sub(
                r"\b(?:take|tablet|tablets|tab|tabs|capsule|capsules|"
                r"cap|caps|syrup|injection|daily|twice|thrice)\b",
                "",
                cleaned_line,
                flags=re.IGNORECASE,
            )
            cleaned_line = " ".join(cleaned_line.split()).strip(" -:,.")
            
            if cleaned_line and len(cleaned_line) <= 80:
                medicine_candidates.append(cleaned_line)

            # Include the preceding line as context when it is short.
            if index > 0 and len(lines[index - 1]) <= 80:
                medicine_candidates.append(lines[index - 1])

    return {
        "medicine_candidates": _unique_case_insensitive(
            medicine_candidates
        ),
        "dosage_candidates": _unique_case_insensitive(
            dosage_candidates
        ),
        "frequency_candidates": _unique_case_insensitive(
            frequency_candidates
        ),
        "duration_candidates": _unique_case_insensitive(
            duration_candidates
        ),
        "date_candidates": _unique_case_insensitive(date_candidates),
        "medical_term_candidates": _unique_case_insensitive(
            medical_term_candidates
        ),
        "notice": (
            "These are automatically detected text candidates, not "
            "verified medical instructions or a diagnosis. OCR may "
            "misread names, numbers and units. Confirm all important "
            "information with a qualified healthcare professional."
        ),
    }
