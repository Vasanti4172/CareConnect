
from pydantic import BaseModel


class MedicalAnalysisResponse(BaseModel):
    document_id: str
    medicine_candidates: list[str]
    dosage_candidates: list[str]
    frequency_candidates: list[str]
    duration_candidates: list[str]
    date_candidates: list[str]
    medical_term_candidates: list[str]
    notice: str
