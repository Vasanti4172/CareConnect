import re


_MEDICINE_LINE = re.compile(
    r"\b(?:tablet|tablets|tab|tabs|capsule|capsules|cap|caps|syrup|"
    r"injection|inj|medicine|medication|dose|dosage)\b",
    re.IGNORECASE,
)
_DOSE_LINE = re.compile(
    r"\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|mL|IU|units?|%)\b|"
    r"\b\d+(?:\.\d+)?\s*(?:tablets?|tabs?|capsules?|caps?|drops?|puffs?)\b|"
    r"\b\d+\s*[-/]\s*\d+\s*[-/]\s*\d+\b",
    re.IGNORECASE,
)
_INSTRUCTION_LINE = re.compile(
    r"\b(?:take|taken|apply|use|give|administer|before food|after food|"
    r"before meals|after meals|with food|at bedtime|morning|afternoon|"
    r"night|daily|twice|thrice|once|every \d+ hours?|OD|BD|TDS|QID|SOS)\b",
    re.IGNORECASE,
)
_FREQUENCY_LINE = re.compile(
    r"\b(?:once|twice|thrice|daily|every\s+\d+\s+hours?|OD|BD|TDS|QID|SOS|"
    r"morning|afternoon|night|at bedtime)\b|"
    r"\b\d+\s*[-/]\s*\d+\s*[-/]\s*\d+\b",
    re.IGNORECASE,
)
_DURATION_LINE = re.compile(r"\b(?:for\s+)?\d+\s*(?:days?|weeks?|months?)\b", re.IGNORECASE)
_PRIORITY_LINE = re.compile(
    r"\b(?:diagnosis|impression|finding|result|advice|review|follow.?up|"
    r"test|report|date|allergy|warning)\b",
    re.IGNORECASE,
)


def _clean_lines(text: str) -> list[str]:
    return [
        re.sub(r"\s+", " ", line).strip(" •\t-")
        for line in (text or "").splitlines()
        if line.strip()
    ]


def _unique(lines: list[str]) -> list[str]:
    result = []
    seen = set()
    for line in lines:
        cleaned = line.strip()
        key = cleaned.casefold()
        if cleaned and key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


def summarize_medical_text(text: str, max_sentences: int = 4, max_chars: int = 650) -> str:
    """Create a concise, easy-to-scan summary grounded in extracted text."""
    if not text or not text.strip():
        return "No readable text found to summarize."

    lines = _clean_lines(text)
    if not lines:
        return "No readable text found to summarize."

    med_lines = []
    for idx, line in enumerate(lines):
        if _MEDICINE_LINE.search(line) or _DOSE_LINE.search(line) or _INSTRUCTION_LINE.search(line):
            if idx > 0 and len(lines[idx - 1]) <= 80:
                med_lines.append(lines[idx - 1])
            med_lines.append(line)

    med_lines = _unique(med_lines)

    if med_lines:
        follow_ups = [
            line for line in lines
            if re.search(r"\b(?:review|follow.?up|repeat test|return on)\b", line, re.IGNORECASE)
        ]
        picked = _unique(med_lines + follow_ups)[:max_sentences]
        out = [
            "Medication & care points from document:",
            *[f"• {item}" for item in picked],
        ]
        if not any(_DURATION_LINE.search(item) for item in picked):
            out.append("• Check duration and follow-up date on the original sheet.")
    else:
        priority = [line for line in lines if _PRIORITY_LINE.search(line)]
        picked = _unique(priority or lines)[:max_sentences]
        out = [
            "Key points from document:",
            *[f"• {item}" for item in picked],
        ]

    summary = "\n".join(out)
    if len(summary) > max_chars:
        summary = summary[:max_chars].rsplit(" ", 1)[0].rstrip(" ,;:") + "…"
    return summary