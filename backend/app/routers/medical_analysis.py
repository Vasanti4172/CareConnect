
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_patient
from app.models.medical_document import MedicalDocument
from app.models.processing_record import ProcessingRecord
from app.schemas.medical_analysis import MedicalAnalysisResponse
from app.services.medical_analysis import analyze_medical_text


router = APIRouter(
    prefix="/documents",
    tags=["Medical Text Analysis"],
)


@router.post(
    "/{document_id}/analyze",
    response_model=MedicalAnalysisResponse,
)
def analyze_document(
    document_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_patient),
):
    document = (
        db.query(MedicalDocument)
        .filter(
            MedicalDocument.id == document_id,
            MedicalDocument.owner_id == current_user.id,
        )
        .first()
    )

    if not document:
        raise HTTPException(
            status_code=404,
            detail="Document not found.",
        )

    processing_record = (
        db.query(ProcessingRecord)
        .filter(ProcessingRecord.document_id == document_id)
        .first()
    )

    if not processing_record or not processing_record.extracted_text:
        raise HTTPException(
            status_code=400,
            detail="Process this document before running medical analysis.",
        )

    result = analyze_medical_text(processing_record.extracted_text)

    return {
        "document_id": document_id,
        **result,
    }
