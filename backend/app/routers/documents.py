from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_patient
from app.db.session import get_db
from app.models.medical_document import MedicalDocument
from app.models.user import User
from app.schemas.document import (
    DocumentDeleteResponse,
    DocumentResponse,
)
from app.services.document_storage import (
    delete_stored_document,
    get_stored_document_path,
    save_uploaded_document,
    validate_category,
)


router = APIRouter(
    prefix="/documents",
    tags=["Medical Documents"],
)


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    category: str = Form(...),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    normalized_category = validate_category(category)

    storage_key, file_size, mime_type = (
        await save_uploaded_document(file)
    )

    document = MedicalDocument(
        owner_id=current_user.id,
        original_filename=file.filename,
        storage_key=storage_key,
        category=normalized_category,
        mime_type=mime_type,
        file_size=file_size,
    )

    try:
        db.add(document)
        db.commit()
        db.refresh(document)
    except Exception:
        db.rollback()
        delete_stored_document(storage_key)
        raise HTTPException(
            500,
            "Unable to save document information.",
        )
    finally:
        await file.close()

    return document


@router.get(
    "",
    response_model=list[DocumentResponse],
)
def list_documents(
    current_user: User = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    statement = (
        select(MedicalDocument)
        .where(MedicalDocument.owner_id == current_user.id)
        .order_by(MedicalDocument.uploaded_at.desc())
    )

    return list(db.scalars(statement).all())


@router.get("/{document_id}/view")
def view_document(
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

    path = get_stored_document_path(document.storage_key)

    return FileResponse(
        path=path,
        media_type=document.mime_type,
        filename=document.original_filename,
        content_disposition_type="inline",
        headers={"Cache-Control": "no-store"},
    )


@router.delete(
    "/{document_id}",
    response_model=DocumentDeleteResponse,
)
def delete_document(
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

    storage_key = document.storage_key

    try:
        db.delete(document)
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(500, "Unable to delete document.")

    try:
        delete_stored_document(storage_key)
    except (OSError, HTTPException):
        # Database metadata is deleted; orphan cleanup can be handled
        # by a maintenance task.
        pass

    return DocumentDeleteResponse(
        message="Document deleted successfully.",
        document_id=document_id,
    )