
from typing import Literal

from pydantic import BaseModel


class TranslationRequest(BaseModel):
    target_language: Literal["en", "te", "hi", "ta", "ml"]


class TranslationResponse(BaseModel):
    document_id: str
    source_language: str
    target_language: str
    translated_text: str
    status: str
    notice: str


class SimplificationResponse(BaseModel):
    document_id: str
    readable_text: str
    term_explanations: list[dict[str, str]]
    status: str
    notice: str
