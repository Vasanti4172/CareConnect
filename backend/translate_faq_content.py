
import json
import shutil
import time
from pathlib import Path

from deep_translator import MyMemoryTranslator

FAQ_FILE = (
    Path(__file__).resolve().parent
    / "app"
    / "data"
    / "knowledge_base"
    / "faqs.json"
)

BACKUP_FILE = FAQ_FILE.with_name("faqs.before_translation.json")

LANGUAGES = {
    "te": "te-IN",
    "hi": "hi-IN",
}

FIELDS = ("question", "answer")


def translate_text(text: str, target: str) -> str:
    translator = MyMemoryTranslator(
        source="en-GB",
        target=target,
    )
    return translator.translate(text)


def main():
    if not FAQ_FILE.exists():
        raise FileNotFoundError(FAQ_FILE)

    shutil.copy2(FAQ_FILE, BACKUP_FILE)

    records = json.loads(FAQ_FILE.read_text(encoding="utf-8"))

    translated_count = 0
    skipped_count = 0

    for item in records:
        if not isinstance(item, dict):
            continue

        for field in FIELDS:
            values = item.get(field)

            if not isinstance(values, dict):
                continue

            english = values.get("en")

            if not isinstance(english, str) or not english.strip():
                continue

            for language, target in LANGUAGES.items():
                if values.get(language):
                    continue

                print(
                    f"Translating {item.get('id')} "
                    f"{field} -> {language}"
                )

                try:
                    translated = translate_text(english, target)

                    if not translated or not translated.strip():
                        raise ValueError("Empty translation")

                    values[language] = translated.strip()
                    translated_count += 1

                    time.sleep(1.5)

                except Exception as error:
                    skipped_count += 1
                    print(
                        f"FAILED: {item.get('id')} "
                        f"{field} -> {language}: {error}"
                    )

        # Never mark machine translations as reviewed.
        statuses = item.setdefault(
            "translation_review_status", {}
        )
        statuses.setdefault("en", "not_required")
        statuses.setdefault("te", "pending")
        statuses.setdefault("hi", "pending")

    FAQ_FILE.write_text(
        json.dumps(records, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print("\nTranslation migration completed.")
    print(f"New translations: {translated_count}")
    print(f"Skipped translations: {skipped_count}")
    print(f"Backup: {BACKUP_FILE}")


if __name__ == "__main__":
    main()
