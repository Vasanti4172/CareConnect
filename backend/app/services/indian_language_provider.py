import base64
import httpx
from fastapi import HTTPException
from app.core.config import settings

BASE = "https://api.sarvam.ai"
LANGUAGES = {"en":"en-IN","te":"te-IN","hi":"hi-IN","ta":"ta-IN","ml":"ml-IN"}

def headers():
    if not settings.SARVAM_API_KEY:
        raise HTTPException(503, "Sarvam is not configured. Add SARVAM_API_KEY to backend/.env.")
    return {"api-subscription-key": settings.SARVAM_API_KEY}

def translate_with_sarvam(text: str, source: str, target: str) -> str:
    if source not in LANGUAGES or target not in LANGUAGES:
        raise ValueError("Supported languages are en, te, hi, ta and ml.")
    if source == target: return text
    parts = [text[i:i+800] for i in range(0, len(text), 800)]
    output = []
    try:
        with httpx.Client(timeout=settings.SARVAM_TIMEOUT_SECONDS) as client:
            for part in parts:
                r = client.post(BASE + "/translate",
                    headers={**headers(), "Content-Type":"application/json"},
                    json={"input":part,"source_language_code":LANGUAGES[source],
                          "target_language_code":LANGUAGES[target],
                          "model":settings.SARVAM_TRANSLATE_MODEL})
                r.raise_for_status()
                data = r.json()
                value = data.get("translated_text")
                if not value and data.get("translations"):
                    value = data["translations"][0].get("translated_text")
                if not value: raise RuntimeError("Sarvam returned an empty translation.")
                output.append(value)
        return "\n".join(output)
    except (httpx.HTTPError, KeyError, IndexError, TypeError) as exc:
        raise RuntimeError("Sarvam translation is temporarily unavailable.") from exc

def speech_to_text(audio: bytes, filename: str, content_type: str, language: str) -> str:
    if language not in LANGUAGES: raise ValueError("Unsupported speech language.")
    try:
        with httpx.Client(timeout=settings.SARVAM_TIMEOUT_SECONDS) as client:
            r=client.post(BASE+"/speech-to-text",headers=headers(),
                data={"model":settings.SARVAM_STT_MODEL,"language_code":LANGUAGES[language]},
                files={
                "file": (
                    filename or "careconnect-recording.webm",
                    audio,
                    "audio/webm",
                )
            })
        r.raise_for_status()
        transcript=r.json().get("transcript","").strip()
        if not transcript: raise RuntimeError("No speech was recognized. Please try again.")
        return transcript
    except httpx.HTTPStatusError as exc:
        print(
            f"SARVAM STT ERROR | HTTP {exc.response.status_code} | "
            f"{exc.response.text[:1000]}"
        )
        raise RuntimeError(
            "Sarvam speech recognition failed. Check backend terminal."
        ) from exc
    except httpx.HTTPError as exc:
        print(f"SARVAM STT CONNECTION ERROR: {type(exc).__name__}: {exc}")
        raise RuntimeError(
            "Sarvam speech recognition is temporarily unavailable."
        ) from exc

def text_to_speech(text: str, language: str) -> bytes:
    if language not in LANGUAGES: raise ValueError("Unsupported speech language.")
    try:
        with httpx.Client(timeout=settings.SARVAM_TIMEOUT_SECONDS) as client:
            print(
    f"SARVAM TTS | Original characters: {len(text)} | "
    f"Characters sent: {len(text[:300])}"
)
            r = client.post(
                BASE + "/text-to-speech",
                headers={**headers(), "Content-Type": "application/json"},
                json={
                    "text": text[:300],
                    "language_code": LANGUAGES[language],
                    "speaker": "shubh",
                    "model": settings.SARVAM_TTS_MODEL,
                    "enable_preprocessing": True,
                    "output_audio_codec": "mp3",
                },
            )
            r.raise_for_status()

        data = r.json()
        audios = data.get("audios") or []

        if not audios:
            raise RuntimeError("Sarvam returned no audio data.")

        audio_bytes = base64.b64decode(audios[0], validate=True)

        if not audio_bytes:
            raise RuntimeError("Sarvam returned empty audio.")

        return audio_bytes
    except httpx.HTTPStatusError as exc:
        print(
            f"SARVAM TTS ERROR | HTTP {exc.response.status_code} | "
            f"{exc.response.text[:1000]}"
        )
        raise RuntimeError(
            "Sarvam TTS request failed. Check backend terminal."
        ) from exc
    except (httpx.HTTPError, ValueError, KeyError, IndexError) as exc:
        print(f"SARVAM TTS CONNECTION/RESPONSE ERROR: {type(exc).__name__}: {exc}")
        raise RuntimeError(
            "Sarvam speech playback is temporarily unavailable."
        ) from exc