import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_patient
from app.db.session import get_db
from app.models.medical_document import MedicalDocument
from app.models.processing_record import ProcessingRecord
from app.models.user import User
from app.schemas.processing import (
    ProcessDocumentRequest,
    ProcessingResponse,
    DocumentSummaryRequest,
    DocumentSummaryResponse,
)
from app.services.document_processor import extract_text_from_document
from app.services.document_summary import summarize_medical_text
from app.services.translation_service import translate_text, TranslationUnavailableError


logger = logging.getLogger(__name__)


def build_processing_notice(extraction_method: str) -> str:
    method = (extraction_method or "").lower()
    used_gemini = "gemini_ocr" in method
    used_tesseract = "tesseract_fallback" in method

    if not used_gemini and not used_tesseract:
        return (
            "Selectable PDF text was extracted directly; OCR was not needed. "
            "Check the extracted text against the original document."
        )

    providers = []
    if used_gemini:
        providers.append("Gemini OCR")
    if used_tesseract:
        providers.append("local Tesseract fallback")
    provider_text = " and ".join(providers)

    if "confidence_unavailable" in method and used_gemini:
        confidence_note = " Gemini does not provide a calibrated OCR confidence score."
    elif "confidence_unavailable" in method:
        confidence_note = " No calibrated OCR confidence score was available."
    elif "low_confidence" in method:
        confidence_note = " Review the low-confidence OCR text carefully."
    else:
        confidence_note = ""

    return (
        f"Scanned or image-based content was read using {provider_text}."
        f"{confidence_note} OCR can misread handwritten medicine names, strengths, "
        "dosage, frequency and duration. Verify every important detail against "
        "the original document and with a qualified healthcare professional. "
        "This extraction does not create a medication schedule."
    )




def translate_summary_text(summary: str, target_language: str) -> str:
    """Translate the patient-facing summary; the original OCR text remains available separately."""
    if target_language == "en":
        return summary
    return translate_text(summary, target_language)


def mark_document_failed(db: Session, document_id: str, owner_id: str) -> None:
    try:
        db.rollback()
        failed_document = db.get(MedicalDocument, document_id)
        if failed_document is not None and failed_document.owner_id == owner_id:
            failed_document.processing_status = "failed"
            db.commit()
    except Exception:
        db.rollback()
        logger.exception(
            "Could not mark document processing as failed for document_id=%s",
            document_id,
        )


router = APIRouter(
    prefix="/documents",
    tags=["Document Processing"],
)


@router.post(
    "/{document_id}/process",
    response_model=ProcessingResponse,
)
def process_document(
    document_id: str,
    data: ProcessDocumentRequest,
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    document = db.scalar(
        select(MedicalDocument).where(
            MedicalDocument.id == document_id,
            MedicalDocument.owner_id == current_user.id,
        )
    )

    if document is None:
        raise HTTPException(404, "Document not found.")

    try:
        extracted_text, extraction_method = (
            extract_text_from_document(document.storage_key)
        )

        record = db.scalar(
            select(ProcessingRecord).where(
                ProcessingRecord.document_id == document.id
            )
        )

        if record is None:
            record = ProcessingRecord(
                document_id=document.id,
                extraction_method=extraction_method,
                target_language=data.target_language,
                extracted_text=extracted_text,
                status="completed",
            )
            db.add(record)
        else:
            record.extraction_method = extraction_method
            record.target_language = data.target_language
            record.extracted_text = extracted_text
            record.translated_text = None
            record.simplified_text = None
            record.status = "completed"

        document.processing_status = "extracted"

        db.commit()
        db.refresh(record)

        return ProcessingResponse(
            document_id=document.id,
            extraction_method=record.extraction_method,
            target_language=record.target_language,
            extracted_text=record.extracted_text,
            translated_text=record.translated_text,
            simplified_text=record.simplified_text,
            status=record.status,
            created_at=record.created_at,
            notice=build_processing_notice(record.extraction_method)
        )

    except HTTPException as exc:
        db.rollback()
        if exc.status_code >= 500:
            mark_document_failed(db, document_id, current_user.id)
        raise
    except ValueError as exc:
        db.rollback()
        failed_document = db.get(MedicalDocument, document_id)
        if failed_document is not None and failed_document.owner_id == current_user.id:
            failed_document.processing_status = "failed"
            db.commit()
        raise HTTPException(422, str(exc)) from exc

    except Exception as exc:
        logger.exception(
            "Document processing failed for document_id=%s",
            document_id,
        )
        mark_document_failed(db, document_id, current_user.id)
        raise HTTPException(
            500,
            "Document processing failed. Check the backend terminal for the detailed error.",
        ) from exc


@router.post(
    "/{document_id}/summary",
    response_model=DocumentSummaryResponse,
)
def summarize_document(
    document_id: str,
    data: DocumentSummaryRequest,
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    document = db.scalar(
        select(MedicalDocument).where(
            MedicalDocument.id == document_id,
            MedicalDocument.owner_id == current_user.id,
        )
    )
    if document is None:
        raise HTTPException(404, "Document not found.")

    record = db.scalar(
        select(ProcessingRecord).where(ProcessingRecord.document_id == document.id)
    )
    if record is None or not record.extracted_text:
        raise HTTPException(400, "Extract the document text before creating a summary.")

    summary = summarize_medical_text(record.extracted_text)
    if data.target_language != "en":
        try:
            summary = translate_summary_text(summary, data.target_language)
        except TranslationUnavailableError as exc:
            raise HTTPException(503, str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    notice = (
        "This summary repeats text detected in the document. It is not a diagnosis "
        "or a new treatment instruction. OCR and translation can be inaccurate. "
        "Check medicine names, strengths, dosage and duration against the original "
        "document and confirm unclear details with a qualified healthcare professional."
    )
    if data.target_language != "en":
        try:
            notice = translate_text(notice, data.target_language)
        except TranslationUnavailableError as exc:
            raise HTTPException(503, str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

    return DocumentSummaryResponse(
        document_id=document.id,
        source_language="en",
        target_language=data.target_language,
        summary_text=summary,
        status="completed",
        notice=notice,
    )


@router.get(
    "/{document_id}/processing",
    response_model=ProcessingResponse,
)
def get_processing_result(
    document_id: str,
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    document = db.scalar(
        select(MedicalDocument).where(
            MedicalDocument.id == document_id,
            MedicalDocument.owner_id == current_user.id,
        )
    )

    if document is None:
        raise HTTPException(404, "Document not found.")

    record = db.scalar(
        select(ProcessingRecord).where(
            ProcessingRecord.document_id == document.id
        )
    )

    if record is None:
        raise HTTPException(
            404,
            "This document has not been processed yet.",
        )

    return ProcessingResponse(
        document_id=document.id,
        extraction_method=record.extraction_method,
        target_language=record.target_language,
        extracted_text=record.extracted_text,
        translated_text=record.translated_text,
        simplified_text=record.simplified_text,
        status=record.status,
        created_at=record.created_at,
        notice=build_processing_notice(record.extraction_method),
    )