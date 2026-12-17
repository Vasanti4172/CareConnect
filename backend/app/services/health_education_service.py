
import json
from copy import deepcopy
from pathlib import Path


DATA_DIR = (
    Path(__file__).resolve().parents[1]
    / "data"
    / "knowledge_base"
)

BASE_FILE = DATA_DIR / "health_education.json"
TRANSLATION_FILE = DATA_DIR / "health_education_translations.json"

ALLOWED_CATEGORIES = {
    "maternal_health",
    "child_health",
    "elderly_care",
    "general_health",
}


def get_health_education(
    category: str | None = None,
    language: str = "en",
) -> list[dict]:

    with BASE_FILE.open("r", encoding="utf-8") as file:
        records = json.load(file)

    if language == "en":
        records = [
            {
                **item,
                "language": "en",
                "translation_review_status": "not_required",
            }
            for item in records
        ]

    else:
        with TRANSLATION_FILE.open("r", encoding="utf-8") as file:
            translations = json.load(file)

        localized_records = {
            item["id"]: item
            for item in translations.get(language, [])
        }

        result = []

        for record in records:
            localized = localized_records.get(record["id"])

            required_fields = (
                "title",
                "summary",
                "key_points",
                "seek_help",
            )

            if localized and all(
                field in localized for field in required_fields
            ):
                item = deepcopy(record)

                for field in required_fields:
                    item[field] = localized[field]

                item["language"] = language
                item["translation_review_status"] = "pending_review"

            else:
                # Keep the original educational content available.
                item = {
                    **record,
                    "language": "en",
                    "requested_language": language,
                    "translation_review_status": "not_available",
                }

            result.append(item)

        records = result

    if category is not None:
        if category not in ALLOWED_CATEGORIES:
            return []

        records = [
            item
            for item in records
            if item.get("category") == category
        ]

    return records