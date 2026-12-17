
import logging
from io import BytesIO

from PIL import Image
from fastapi import HTTPException
from google import genai
from google.genai import types

from app.core.config import settings

logger = logging.getLogger(__name__)

OCR_PROMPT = """
Transcribe this prescription image.

For every medicine, return:
- Exact visible medicine name
- Strength
- Dosage
- Frequency
- Duration
- Timing instructions

For every field, classify it as:
CLEAR, UNCERTAIN, or NOT_VISIBLE.

Rules:
1. Never guess handwriting.
2. Do not replace an unclear medicine name with a likely medicine.
3. Do not infer dosage or frequency.
4. Preserve the original written text wherever possible.
5. If two readings are possible, list both as uncertain.
6. Do not create a medication schedule.
7. This is transcription only, not medical advice.

At the end, list all unclear portions requiring
confirmation by a qualified healthcare professional.
"""


def extract_document_text(
    image_bytes: bytes,
) -> tuple[str, float | None]:

    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Gemini OCR is not configured. Check GEMINI_API_KEY in backend/.env."
        )

    try:
        with Image.open(BytesIO(image_bytes)) as image:
            image_format = image.format

        mime_types = {
            "JPEG": "image/jpeg",
            "PNG": "image/png",
        }

        mime_type = mime_types.get(image_format)

        if not mime_type:
            raise ValueError("Only JPG and PNG images are supported for OCR.")

        client = genai.Client(api_key=settings.GEMINI_API_KEY)

        response = client.models.generate_content(
            model=settings.GEMINI_OCR_MODEL,
            contents=[
                types.Part.from_bytes(
                    data=image_bytes,
                    mime_type=mime_type,
                ),
                OCR_PROMPT,
            ],
            config=types.GenerateContentConfig(
                temperature=0,
                max_output_tokens=2000,
            ),
        )

        extracted_text = (response.text or "").strip()

        if not extracted_text:
            raise RuntimeError("Gemini returned no readable OCR text.")

        # Gemini's transcription response does not provide a
        # calibrated OCR confidence score.
        return extracted_text, None

    except ValueError:
        raise

    except Exception as exc:
        logger.exception("Gemini document OCR failed.")

        raise RuntimeError(
            "Gemini OCR failed. Check the backend logs for the provider error."
        ) from exc


# Backward-compatible name for older imports.
extract_handwritten_text = extract_document_text
