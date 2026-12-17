
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_patient
from app.models.medical_document import MedicalDocument
from app.models.processing_record import ProcessingRecord
from app.schemas.language import (
    TranslationRequest,
    TranslationResponse,
    SimplificationResponse,
)
from app.services.translation_service import (
    translate_text,
    TranslationUnavailableError,
)
from app.services.simplification_service import simplify_medical_text


router = APIRouter(
    prefix="/documents",
    tags=["Translation and Simplification"],
)


def get_owned_processing_record(document_id, current_user, db):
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

    record = (
        db.query(ProcessingRecord)
        .filter(ProcessingRecord.document_id == document_id)
        .first()
    )

    if not record or not record.extracted_text:
        raise HTTPException(
            status_code=400,
            detail="Process this document before continuing.",
        )

    return record


@router.post(
    "/{document_id}/translate",
    response_model=TranslationResponse,
)
def translate_document(
    document_id: str,
    request: TranslationRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_patient),
):
    record = get_owned_processing_record(
        document_id, current_user, db
    )

    if request.target_language == "en":
        translated = record.extracted_text
    else:
        try:
            translated = translate_text(
                record.extracted_text,
                request.target_language,
            )
        except TranslationUnavailableError as exc:
            raise HTTPException(
                status_code=503,
                detail=str(exc),
            )
        except ValueError as exc:
            raise HTTPException(
                status_code=400,
                detail=str(exc),
            )

    record.translated_text = translated
    record.target_language = request.target_language
    db.commit()

    return {
        "document_id": document_id,
        "source_language": "en",
        "target_language": request.target_language,
        "translated_text": translated,
        "status": "completed",
        "notice": (
            "Machine-generated translation. Medical names, numbers "
            "and instructions must be checked by a healthcare professional."
        ),
    }


@router.post(
    "/{document_id}/simplify",
    response_model=SimplificationResponse,
)
def simplify_document(
    document_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_patient),
):
    record = get_owned_processing_record(
        document_id, current_user, db
    )

    result = simplify_medical_text(record.extracted_text)

    record.simplified_text = result["readable_text"]
    db.commit()

    return {
        "document_id": document_id,
        **result,
        "status": "completed",
    }
