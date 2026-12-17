from datetime import datetime
from pydantic import BaseModel, Field

class ProcessDocumentRequest(BaseModel):
    target_language: str = Field(default="en", pattern="^(en|te|hi|ta|ml)$")
    # Retained for API compatibility. Scanned pages use Gemini OCR, then local Tesseract fallback.
    use_cloud_ocr: bool = True

class ProcessingResponse(BaseModel):
    document_id: str
    extraction_method: str
    target_language: str
    extracted_text: str
    translated_text: str | None
    simplified_text: str | None
    status: str
    created_at: datetime
    notice: str | None = None


class DocumentSummaryRequest(BaseModel):
    target_language: str = Field(default="en", pattern="^(en|te|hi|ta|ml)$")


class DocumentSummaryResponse(BaseModel):
    document_id: str
    source_language: str
    target_language: str
    summary_text: str
    status: str
    notice: str
