
import json
from copy import deepcopy
from pathlib import Path


DATA_DIR = (
    Path(__file__).resolve().parents[1]
    / "data"
    / "knowledge_base"
)

BASE_FILE = DATA_DIR / "emergency.json"
TRANSLATION_FILE = DATA_DIR / "emergency_translations.json"


def get_emergency_information(language: str = "en") -> dict:
    with BASE_FILE.open("r", encoding="utf-8") as file:
        result = json.load(file)

    if language == "en":
        result["language"] = "en"
        return result

    with TRANSLATION_FILE.open("r", encoding="utf-8") as file:
        translations = json.load(file)

    localized = translations.get(language)

    if not localized:
        raise ValueError("Requested emergency language is unavailable.")

    result = deepcopy(result)

    for key, value in localized.items():
        if key == "additional_contacts":
            for index, translated in enumerate(value):
                if index < len(result[key]):
                    result[key][index].update(translated)

        elif key == "emergency_steps":
            for index, translated in enumerate(value):
                if index < len(result[key]):
                    result[key][index]["title"] = translated["title"]
                    result[key][index]["instructions"] = translated["instructions"]

        elif isinstance(value, dict):
            result[key].update(value)

        else:
            result[key] = value

    result["language"] = language
    result["translation_review_status"] = "pending_review"

    return result
