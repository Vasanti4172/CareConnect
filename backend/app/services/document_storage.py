import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status


BACKEND_DIR = Path(__file__).resolve().parents[2]
DOCUMENT_STORAGE_DIR = BACKEND_DIR / "storage" / "documents"

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_FILES = {
    ".pdf": {
        "mime": "application/pdf",
        "signature": b"%PDF-",
    },
    ".png": {
        "mime": "image/png",
        "signature": b"\x89PNG\r\n\x1a\n",
    },
    ".jpg": {
        "mime": "image/jpeg",
        "signature": b"\xff\xd8\xff",
    },
    ".jpeg": {
        "mime": "image/jpeg",
        "signature": b"\xff\xd8\xff",
    },
}

ALLOWED_CATEGORIES = {
    "prescription",
    "discharge_summary",
    "medical_report",
    "other",
}


def validate_category(category: str) -> str:
    normalized = category.strip().lower()

    if normalized not in ALLOWED_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid document category.",
        )

    return normalized


async def save_uploaded_document(file: UploadFile) -> tuple[str, int, str]:
    original_name = Path(file.filename or "").name

    if not original_name:
        raise HTTPException(400, "A valid filename is required.")

    extension = Path(original_name).suffix.lower()

    if extension not in ALLOWED_FILES:
        raise HTTPException(
            400,
            "Unsupported file type. Upload PDF, PNG, JPG or JPEG.",
        )

    expected = ALLOWED_FILES[extension]

    if file.content_type != expected["mime"]:
        raise HTTPException(
            400,
            "File type and extension do not match.",
        )

    content = await file.read(MAX_FILE_SIZE + 1)

    if not content:
        raise HTTPException(400, "The uploaded file is empty.")

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(413, "Maximum upload size is 5 MB.")

    if not content.startswith(expected["signature"]):
        raise HTTPException(
            400,
            "The uploaded file content is invalid or does not match its extension.",
        )

    storage_key = f"{uuid.uuid4().hex}{extension}"

    DOCUMENT_STORAGE_DIR.mkdir(parents=True, exist_ok=True)

    destination = DOCUMENT_STORAGE_DIR / storage_key

    try:
        destination.write_bytes(content)
    except OSError:
        raise HTTPException(
            500,
            "Unable to store the uploaded document.",
        )

    return storage_key, len(content), expected["mime"]


def get_stored_document_path(storage_key: str) -> Path:
    # Only generated storage keys are accepted.
    if Path(storage_key).name != storage_key:
        raise HTTPException(404, "Document not found.")

    path = DOCUMENT_STORAGE_DIR / storage_key

    if not path.is_file():
        raise HTTPException(404, "Stored document not found.")

    return path


def delete_stored_document(storage_key: str) -> None:
    path = get_stored_document_path(storage_key)
    path.unlink(missing_ok=True)