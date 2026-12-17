
from io import BytesIO
from pathlib import Path
import os

import fitz
import pytesseract
from PIL import Image
from pytesseract import Output

from fastapi import HTTPException

from app.services.document_storage import get_stored_document_path
from app.services.gemini_ocr import extract_document_text


MAX_PDF_PAGES = 20

# Optional Windows configuration.
# Example:
# TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe
if os.getenv("TESSERACT_CMD"):
    pytesseract.pytesseract.tesseract_cmd = os.getenv("TESSERACT_CMD")

# Default OCR language.
# Can be changed to "eng+tel" or "eng+hin" if those language
# traineddata files are installed in Tesseract.
TESSERACT_LANG = os.getenv("TESSERACT_LANG", "eng")


def _extract_with_tesseract(image_bytes: bytes) -> tuple[str, float | None]:
    """Fallback OCR using locally installed Tesseract."""

    try:
        with Image.open(BytesIO(image_bytes)) as image:
            image = image.convert("RGB")

            data = pytesseract.image_to_data(
                image,
                lang=TESSERACT_LANG,
                output_type=Output.DICT,
                config="--psm 6",
            )

            words = []
            confidences = []

            for word, confidence in zip(
                data["text"],
                data["conf"],
            ):
                word = word.strip()

                try:
                    confidence = float(confidence)
                except (ValueError, TypeError):
                    continue

                if word and confidence >= 0:
                    words.append(word)
                    confidences.append(confidence)

            text = " ".join(words).strip()

            average_confidence = (
                sum(confidences) / len(confidences) / 100
                if confidences
                else None
            )

            return text, average_confidence

    except Exception as exc:
        raise RuntimeError(
            f"Tesseract OCR failed: {exc}"
        ) from exc


def _extract_with_fallback(
    image_bytes: bytes,
) -> tuple[str, str, float | None]:
    """
    Try Gemini OCR first.
    If Gemini fails or returns empty text, use Tesseract.
    """

    gemini_error = None

    try:
        text, confidence = extract_document_text(image_bytes)

        if text and text.strip():
            return text.strip(), "gemini_ocr", confidence

        gemini_error = "Gemini returned empty OCR text."

    except Exception as exc:
        gemini_error = str(exc)

    # Gemini failed: attempt local Tesseract OCR.
    try:
        text, confidence = _extract_with_tesseract(image_bytes)

        if text:
            return text, "tesseract_fallback", confidence

        raise RuntimeError("Tesseract returned empty OCR text.")

    except Exception as tess_error:
        raise HTTPException(
            status_code=503,
            detail=(
                "Document OCR failed. "
                f"Gemini error: {gemini_error}. "
                f"Tesseract error: {tess_error}"
            ),
        ) from tess_error


def extract_text_from_document(storage_key: str) -> tuple[str, str]:
    """Extract text from PDFs and supported image documents."""

    path = get_stored_document_path(storage_key)
    extension = Path(storage_key).suffix.lower()

    if extension == ".pdf":
        return extract_text_from_pdf(path)

    if extension in {".png", ".jpg", ".jpeg"}:
        return extract_text_from_image(path)

    raise ValueError("Unsupported document format.")


def extract_text_from_pdf(path: Path) -> tuple[str, str]:
    extracted_pages: list[str] = []
    methods: list[str] = []
    confidences: list[float] = []

    try:
        with fitz.open(path) as pdf:
            if pdf.is_encrypted:
                raise ValueError(
                    "Password-protected PDFs are not supported."
                )

            if len(pdf) == 0:
                raise ValueError("The PDF contains no pages.")

            if len(pdf) > MAX_PDF_PAGES:
                raise ValueError(
                    f"PDF exceeds the {MAX_PDF_PAGES}-page processing limit."
                )

            for page in pdf:
                # Prefer selectable PDF text.
                page_text = page.get_text("text").strip()

                if page_text:
                    extracted_pages.append(page_text)
                    methods.append("pdf_text")
                    continue

                # Scanned or handwritten page: render to image.
                pixmap = page.get_pixmap(
                    matrix=fitz.Matrix(2, 2),
                    alpha=False,
                )

                image_bytes = pixmap.tobytes("png")

                text, method, confidence = _extract_with_fallback(
                    image_bytes
                )

                extracted_pages.append(text)
                methods.append(method)

                if confidence is not None:
                    confidences.append(confidence)

    except (ValueError, HTTPException):
        raise

    except Exception as exc:
        raise ValueError(
            "Unable to read this PDF. Check that the file is valid."
        ) from exc

    final_text = "\n\n".join(
        page for page in extracted_pages if page
    ).strip()

    if not final_text:
        raise ValueError(
            "No readable text was found in this document."
        )

    unique_methods = list(dict.fromkeys(methods))

    method = "+".join(unique_methods)

    if confidences:
        average = sum(confidences) / len(confidences)
        method += f"_confidence_{average:.2f}"

        if average < 0.75:
            method += "_low_confidence"
    elif any(item != "pdf_text" for item in methods):
        method += "_confidence_unavailable"

    return final_text, method


def extract_text_from_image(path: Path) -> tuple[str, str]:
    try:
        with Image.open(path) as image:
            image.verify()

        image_bytes = path.read_bytes()

        text, method, confidence = _extract_with_fallback(
            image_bytes
        )

    except HTTPException:
        raise

    except Exception as exc:
        raise ValueError(
            "Unable to read this image document."
        ) from exc

    if not text.strip():
        raise ValueError(
            "No readable text was found in this image."
        )

    if confidence is not None:
        method += f"_confidence_{confidence:.2f}"

        if confidence < 0.75:
            method += "_low_confidence"
    else:
        method += "_confidence_unavailable"

    return text, method
