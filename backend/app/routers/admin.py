
import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.security import hash_password
from app.db.session import get_db
from app.models.user import User, UserRole
from app.models.patient_assignment import PatientAssignment
from app.models.worker_patient_access import WorkerPatientAccess
from app.models.medical_document_share import MedicalDocumentShare
from app.models.medical_document import MedicalDocument
from app.models.medication_reminder import MedicationReminder
from app.models.health_content_submission import HealthContentSubmission
from app.schemas.worker_admin import (
    AdminUserResponse,
    AdminUserStatusRequest,
    AdminUserUpdateRequest,
    AdminWorkerApprovalRequest,
    AdminUserApprovalRequest,
    AdminCreateUserRequest,
    KnowledgeReviewRequest,
    KnowledgeSourceVerificationRequest,
)

router = APIRouter(prefix="/admin", tags=["Admin Management"])

KNOWLEDGE_DIR = (
    Path(__file__).resolve().parents[1]
    / "data"
    / "knowledge_base"
)

KNOWLEDGE_FILES = {"faqs", "symptoms", "health_guidance"}


def require_admin(user: User):
    if user.role != UserRole.ADMIN or not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Administrator access is required.",
        )


def user_response(user: User):
    return AdminUserResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role.value,
        preferred_language=user.preferred_language,
        mobile_number=user.mobile_number,
        state=user.state,
        district=user.district,
        mandal=user.mandal,
        village=user.village,
        qualification=user.qualification,
        organization=user.organization,
        service_area=user.service_area,
        health_information=user.health_information,
        approval_status=user.approval_status,
        is_active=user.is_active,
        is_verified=user.is_verified,
        created_at=user.created_at,
    )


def revoke_user_relationships(db: Session, user: User) -> None:
    """Disable assignments, consent and document shares without deleting health records."""
    now = datetime.now(timezone.utc)
    assignments = db.scalars(
        select(PatientAssignment).where(
            (PatientAssignment.patient_id == user.id)
            | (PatientAssignment.worker_id == user.id)
        )
    ).all()
    for assignment in assignments:
        assignment.is_active = False

    accesses = db.scalars(
        select(WorkerPatientAccess).where(
            (WorkerPatientAccess.patient_id == user.id)
            | (WorkerPatientAccess.worker_id == user.id)
        )
    ).all()
    for access in accesses:
        access.is_active = False
        access.revoked_at = now

    shares = db.scalars(
        select(MedicalDocumentShare).where(
            (MedicalDocumentShare.patient_id == user.id)
            | (MedicalDocumentShare.worker_id == user.id)
        )
    ).all()
    for share in shares:
        share.is_active = False


def get_managed_user(db: Session, user_id: str) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.role == UserRole.ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Administrator accounts cannot be edited or managed here.",
        )
    return user


@router.get("/users", response_model=list[AdminUserResponse])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    users = db.scalars(
        select(User).order_by(User.created_at.desc())
    ).all()

    return [user_response(user) for user in users]


@router.get(
    "/registrations/pending",
    response_model=list[AdminUserResponse],
)
def list_pending_registrations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    users = db.scalars(
        select(User)
        .where(
            User.approval_status == "pending",
            User.role.in_([
                UserRole.PATIENT,
                UserRole.HEALTHCARE_WORKER,
            ]),
        )
        .order_by(User.created_at.asc())
    ).all()

    return [user_response(user) for user in users]


@router.patch(
    "/users/{user_id}/approval",
    response_model=AdminUserResponse,
)
def update_user_approval(
    user_id: str,
    payload: AdminUserApprovalRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    user = get_managed_user(db, user_id)

    if payload.approved:
        user.approval_status = "approved"
        user.is_active = True
    else:
        user.approval_status = "rejected"
        user.is_active = False
        revoke_user_relationships(db, user)

    db.commit()
    db.refresh(user)

    return user_response(user)


# Backward-compatible endpoint for existing admin UI.
@router.get(
    "/workers/pending",
    response_model=list[AdminUserResponse],
)
def list_pending_workers(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    users = db.scalars(
        select(User).where(
            User.role == UserRole.HEALTHCARE_WORKER,
            User.approval_status == "pending",
        )
    ).all()

    return [user_response(user) for user in users]


@router.patch(
    "/workers/{user_id}/approval",
    response_model=AdminUserResponse,
)
def update_worker_approval(
    user_id: str,
    payload: AdminWorkerApprovalRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return update_user_approval(
        user_id=user_id,
        payload=AdminUserApprovalRequest(
            approved=payload.approved
        ),
        db=db,
        current_user=current_user,
    )


@router.post(
    "/users",
    response_model=AdminUserResponse,
    status_code=201,
)
def create_user(
    payload: AdminCreateUserRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    if payload.role not in {"patient", "healthcare_worker"}:
        raise HTTPException(
            status_code=400,
            detail="Admin can create patient or healthcare worker accounts only.",
        )

    email = str(payload.email).lower()

    mobile_number = payload.mobile_number.strip()
    existing_email = db.scalar(select(User).where(func.lower(User.email) == email))
    if existing_email:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    existing_mobile = db.scalar(select(User).where(User.mobile_number == mobile_number))
    if existing_mobile:
        raise HTTPException(status_code=409, detail="An account with this mobile number already exists.")

    role = UserRole(payload.role)

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        hashed_password=hash_password(payload.password),
        role=role,
        mobile_number=mobile_number,
        preferred_language=payload.preferred_language,
        state=payload.state if role == UserRole.PATIENT else None,
        district=payload.district if role == UserRole.PATIENT else None,
        mandal=payload.mandal if role == UserRole.PATIENT else None,
        village=payload.village if role == UserRole.PATIENT else None,
        health_information=(
            payload.health_information
            if role == UserRole.PATIENT else None
        ),
        qualification=(
            payload.qualification
            if role == UserRole.HEALTHCARE_WORKER else None
        ),
        organization=(
            payload.organization
            if role == UserRole.HEALTHCARE_WORKER else None
        ),
        service_area=(
            payload.service_area
            if role == UserRole.HEALTHCARE_WORKER else None
        ),
        approval_status="approved",
        is_active=True,
        is_verified=False,
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This email address or mobile number is already registered.",
        )

    return user_response(user)


@router.patch(
    "/users/{user_id}",
    response_model=AdminUserResponse,
)
def update_user(
    user_id: str,
    payload: AdminUserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    user = get_managed_user(db, user_id)
    changes = payload.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(status_code=400, detail="No changes were provided.")

    if user.role == UserRole.PATIENT and any(
        key in changes for key in ("qualification", "organization", "service_area")
    ):
        raise HTTPException(status_code=400, detail="Professional fields can only be updated for healthcare workers.")

    if user.role == UserRole.HEALTHCARE_WORKER and any(
        key in changes for key in ("state", "district", "mandal", "village", "health_information")
    ):
        raise HTTPException(status_code=400, detail="Patient location and health-information fields cannot be updated for healthcare workers.")

    if "full_name" in changes:
        if changes["full_name"] is None:
            raise HTTPException(status_code=400, detail="Full name cannot be empty.")
        changes["full_name"] = changes["full_name"].strip()
        if not changes["full_name"]:
            raise HTTPException(status_code=400, detail="Full name cannot be blank.")

    if "email" in changes:
        if changes["email"] is None:
            raise HTTPException(status_code=400, detail="Email cannot be empty.")
        changes["email"] = str(changes["email"]).lower()
        existing = db.scalar(
            select(User).where(func.lower(User.email) == changes["email"], User.id != user.id)
        )
        if existing:
            raise HTTPException(status_code=409, detail="That email address is already in use.")

    if "mobile_number" in changes:
        if changes["mobile_number"] is None:
            raise HTTPException(status_code=400, detail="Mobile number cannot be empty.")
        changes["mobile_number"] = changes["mobile_number"].strip()
        if not changes["mobile_number"]:
            raise HTTPException(status_code=400, detail="Mobile number cannot be blank.")
        existing_mobile = db.scalar(
            select(User).where(User.mobile_number == changes["mobile_number"], User.id != user.id)
        )
        if existing_mobile:
            raise HTTPException(status_code=409, detail="That mobile number is already in use.")

    for key, value in changes.items():
        setattr(user, key, value)

    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="That email address or mobile number is already in use.")

    return user_response(user)


@router.patch(
    "/users/{user_id}/status",
    response_model=AdminUserResponse,
)
def update_user_status(
    user_id: str,
    payload: AdminUserStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    user = get_managed_user(db, user_id)

    if not payload.is_active:
        user.is_active = False
        revoke_user_relationships(db, user)
    else:
        if user.approval_status != "approved":
            raise HTTPException(
                status_code=400,
                detail="Approve this registration before activating the account.",
            )
        # Reactivation does not silently restore previous assignments or consent.
        user.is_active = True

    db.commit()
    db.refresh(user)
    return user_response(user)


@router.delete("/users/{user_id}")
def archive_user(
    user_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Hard-delete an unused account; archive accounts with linked care or health records."""
    require_admin(current_user)
    user = get_managed_user(db, user_id)

    has_linked_data = any([
        db.scalar(select(MedicalDocument.id).where(
            MedicalDocument.owner_id == user.id
        ).limit(1)),
        db.scalar(select(MedicationReminder.id).where(
            MedicationReminder.user_id == user.id
        ).limit(1)),
        db.scalar(select(PatientAssignment.id).where(
            (PatientAssignment.patient_id == user.id)
            | (PatientAssignment.worker_id == user.id)
            | (PatientAssignment.assigned_by == user.id)
        ).limit(1)),
        db.scalar(select(WorkerPatientAccess.id).where(
            (WorkerPatientAccess.patient_id == user.id)
            | (WorkerPatientAccess.worker_id == user.id)
        ).limit(1)),
        db.scalar(select(MedicalDocumentShare.id).where(
            (MedicalDocumentShare.patient_id == user.id)
            | (MedicalDocumentShare.worker_id == user.id)
        ).limit(1)),
        db.scalar(select(HealthContentSubmission.id).where(
            HealthContentSubmission.submitted_by == user.id
        ).limit(1)),
    ])

    if has_linked_data:
        user.is_active = False
        revoke_user_relationships(db, user)
        db.commit()
        db.refresh(user)
        return {
            "deleted": False,
            "archived": True,
            "message": (
                "This account has linked health or care records. "
                "Access was disabled and linked permissions were revoked; records were retained."
            ),
            "user": user_response(user).model_dump(mode="json"),
        }

    db.delete(user)
    db.commit()
    return {
        "deleted": True,
        "archived": False,
        "message": "The unused account was permanently deleted.",
    }


def read_knowledge(kind: str):
    if kind not in KNOWLEDGE_FILES:
        raise HTTPException(
            status_code=404,
            detail="Unknown knowledge collection.",
        )

    path = KNOWLEDGE_DIR / f"{kind}.json"

    if not path.exists():
        raise HTTPException(
            status_code=404,
            detail="Knowledge file not found.",
        )

    try:
        entries = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        raise HTTPException(
            status_code=500,
            detail="Knowledge file could not be read.",
        )

    if not isinstance(entries, list):
        raise HTTPException(
            status_code=500,
            detail="Knowledge file must contain a JSON list.",
        )

    return path, entries


@router.get("/knowledge/{kind}")
def list_knowledge(
    kind: str,
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    _, entries = read_knowledge(kind)

    # Return the full content object so the admin can actually read and edit
    # localized question/answer, summary, action, key points and source fields.
    return [x for x in entries if isinstance(x, dict)]


@router.patch("/knowledge/{kind}/{entry_id}")
def update_knowledge_content(
    kind: str,
    entry_id: str,
    payload: dict = Body(...),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    path, entries = read_knowledge(kind)

    item = next(
        (x for x in entries if isinstance(x, dict) and x.get("id") == entry_id),
        None,
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Knowledge entry not found.")

    editable_fields = {
        "topic", "keywords", "question", "answer", "title", "summary",
        "warning_signs", "action", "key_points", "source", "sources",
        "population",
    }
    if not payload or any(key not in editable_fields for key in payload):
        raise HTTPException(400, "The update contains unsupported or empty fields.")

    for key, value in payload.items():
        if key in {"topic", "population"} and not isinstance(value, str):
            raise HTTPException(422, f"{key} must be text.")
        if key == "keywords" and (not isinstance(value, list) or not all(isinstance(v, str) for v in value)):
            raise HTTPException(422, "keywords must be a list of text values.")
        if key in {"question", "answer", "title", "summary", "warning_signs", "action", "key_points"} and not isinstance(value, (str, dict, list)):
            raise HTTPException(422, f"{key} has an invalid content format.")
        if key in {"source", "sources"} and not isinstance(value, list):
            raise HTTPException(422, f"{key} must be a list of source entries.")
        item[key] = value

    # Any edit withdraws the previous publication until it is reviewed again.
    item["published"] = False
    item["review_status"] = "pending_clinical_review"
    item["reviewed_at"] = None
    item["reviewed_by"] = None
    item["reviewer_note"] = "Content edited; review again before publication."
    item["source_verified"] = False
    item["source_checked_at"] = None

    fd, temp_name = tempfile.mkstemp(
        prefix=path.stem + "_", suffix=".tmp", dir=str(path.parent)
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(entries, handle, ensure_ascii=False, indent=2)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_name, path)
    finally:
        if os.path.exists(temp_name):
            os.unlink(temp_name)

    return item


@router.patch("/knowledge/{kind}/{entry_id}/source-verification")
def verify_knowledge_sources(
    kind: str,
    entry_id: str,
    payload: KnowledgeSourceVerificationRequest,
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    path, entries = read_knowledge(kind)
    item = next(
        (x for x in entries if isinstance(x, dict) and x.get("id") == entry_id),
        None,
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Knowledge entry not found.")
    if item.get("publication_status") != "source_based_educational":
        raise HTTPException(400, "This content is not classified as source-based educational material.")

    source_entries = item.get("source") or item.get("sources") or []
    if not isinstance(source_entries, list) or not source_entries:
        raise HTTPException(400, "Add at least one reference source before verifying this content.")

    item["source_verified"] = bool(payload.verified)
    item["source_checked_at"] = datetime.now(timezone.utc).date().isoformat() if payload.verified else None
    item["source_reviewer_note"] = payload.reviewer_note

    fd, temp_name = tempfile.mkstemp(prefix=path.stem + "_", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(entries, handle, ensure_ascii=False, indent=2)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_name, path)
    finally:
        if os.path.exists(temp_name):
            os.unlink(temp_name)

    return {"id": entry_id, "source_verified": item["source_verified"], "source_checked_at": item["source_checked_at"]}


@router.patch("/knowledge/{kind}/{entry_id}/review")
def review_knowledge(
    kind: str,
    entry_id: str,
    payload: KnowledgeReviewRequest,
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    path, entries = read_knowledge(kind)

    item = next(
        (
            x for x in entries
            if isinstance(x, dict) and x.get("id") == entry_id
        ),
        None,
    )

    if item is None:
        raise HTTPException(
            status_code=404,
            detail="Knowledge entry not found.",
        )

    now = datetime.now(timezone.utc).isoformat()

    if payload.approved:
        if item.get("publication_status") != "source_based_educational":
            raise HTTPException(
                403,
                "Clinical approval requires an authorized clinical reviewer.",
            )

        if (
            item.get("source_verified") is not True
            or not item.get("source_checked_at")
        ):
            raise HTTPException(
                400,
                "Verified source information is required before publication.",
            )

    item["review_status"] = (
        "approved" if payload.approved else "rejected"
    )
    item["reviewed_at"] = now if payload.approved else None
    item["reviewed_by"] = current_user.id
    item["reviewer_note"] = payload.reviewer_note
    item["published"] = bool(
        payload.approved and payload.publish
    )

    fd, temp_name = tempfile.mkstemp(
        prefix=path.stem + "_",
        suffix=".tmp",
        dir=str(path.parent),
    )

    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(entries, handle, ensure_ascii=False, indent=2)
            handle.flush()
            os.fsync(handle.fileno())

        os.replace(temp_name, path)
    finally:
        if os.path.exists(temp_name):
            os.unlink(temp_name)

    return {
        "id": entry_id,
        "review_status": item["review_status"],
        "published": item["published"],
        "reviewed_at": item["reviewed_at"],
    }
