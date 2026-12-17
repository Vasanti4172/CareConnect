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


def summarize_medical_text(text: str, max_sentences: int = 5, max_chars: int = 900) -> str:
    """
    Create a patient-friendly, source-faithful summary.

    The summary repeats relevant lines from the extracted document. It does not
    infer a medicine name, calculate a dose, interpret abbreviations, or create
    a new medication schedule.
    """
    if not text or not text.strip():
        return "No readable text is available to summarize."

    lines = _clean_lines(text)
    if not lines:
        return "No readable text is available to summarize."

    medicine_instruction_lines = []
    for index, line in enumerate(lines):
        if _MEDICINE_LINE.search(line) or _DOSE_LINE.search(line) or _INSTRUCTION_LINE.search(line):
            if index > 0 and len(lines[index - 1]) <= 90:
                medicine_instruction_lines.append(lines[index - 1])
            medicine_instruction_lines.append(line)

    medicine_instruction_lines = _unique(medicine_instruction_lines)

    if medicine_instruction_lines:
        follow_up_lines = [
            line for line in lines
            if re.search(r"\b(?:review|follow.?up|repeat test|return on)\b", line, re.IGNORECASE)
        ]
        selected = _unique(medicine_instruction_lines + follow_up_lines)[:max_sentences]
        summary_lines = [
            "Medicine or dosage-related text found in your document:",
            *[f"• {line}" for line in selected],
        ]

        has_dose = any(_DOSE_LINE.search(line) for line in selected)
        has_frequency = any(_FREQUENCY_LINE.search(line) for line in selected)
        has_duration = any(_DURATION_LINE.search(line) for line in selected)

        missing = []
        if not has_dose:
            missing.append("a clear strength or dose")
        if not has_frequency:
            missing.append("how often to take it")
        if not has_duration:
            missing.append("how long to take it")
        if missing:
            summary_lines.append("Not clearly detected: " + ", ".join(missing) + ".")

        summary_lines.append(
            "The lines above are copied from extracted text. Check the original "
            "prescription and confirm unclear details with a pharmacist or doctor."
        )
    else:
        # For reports and discharge summaries, select short lines that appear
        # to contain useful document information without inventing meaning.
        candidates = []
        for line in lines:
            if _PRIORITY_LINE.search(line):
                candidates.append(line)
        selected = _unique(candidates or lines)[:max_sentences]
        summary_lines = [
            "Key information found in your document:",
            *[f"• {line}" for line in selected],
            "This is a short summary of extracted text, not a diagnosis or treatment plan. "
            "Check important details against the original document.",
        ]

    summary = "\n".join(summary_lines)
    if len(summary) > max_chars:
        summary = summary[:max_chars].rsplit(" ", 1)[0].rstrip(" ,;:") + "…"
    return summary
