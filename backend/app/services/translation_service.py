import re
from deep_translator import MyMemoryTranslator
from app.core.config import settings
from app.services.indian_language_provider import translate_with_sarvam

class TranslationUnavailableError(Exception):
    pass

LANGUAGES={"en","te","hi","ta","ml"}
FALLBACK_TARGETS={"te":"te-IN","hi":"hi-IN"}
def _chunks(text):
    parts=[]; current=""
    for word in re.split(r"(\s+)",text):
        if len((current+word).encode("utf-8"))>450 and current:
            parts.append(current); current=word
        else: current+=word
    if current: parts.append(current)
    return parts

def translate_text(text: str,target_language: str,source_language: str="en") -> str:
    if not text or not text.strip(): raise ValueError("There is no text available to translate.")
    if target_language not in LANGUAGES or source_language not in LANGUAGES: raise ValueError("Supported languages are en, te, hi, ta and ml.")
    if target_language==source_language: return text
    if settings.SARVAM_API_KEY:
        try: return translate_with_sarvam(text,source_language,target_language)
        except Exception as exc: raise TranslationUnavailableError(str(exc)) from exc
    if source_language=="en" and target_language in FALLBACK_TARGETS:
        try:
            translator=MyMemoryTranslator(source="en-GB",target=FALLBACK_TARGETS[target_language])
            return "".join(translator.translate(chunk) for chunk in _chunks(text))
        except Exception as exc: raise TranslationUnavailableError("The free translation service is temporarily unavailable.") from exc
    raise TranslationUnavailableError("Configure SARVAM_API_KEY for this language pair.")
