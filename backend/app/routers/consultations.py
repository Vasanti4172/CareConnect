from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.consultation import ConsultationRecord
from app.models.patient_assignment import PatientAssignment
from app.models.user import User, UserRole
from app.models.worker_patient_access import WorkerPatientAccess

router = APIRouter(prefix="/consultations", tags=["Consultation & Care Plan"])


class ConsultationCreateRequest(BaseModel):
    patient_id: str = Field(min_length=1, max_length=36)
    language: str = Field(default="en", pattern="^(en|te|hi)$")
    reported_symptoms: str = Field(min_length=2, max_length=2000)
    report_explanation: str = Field(min_length=2, max_length=4000)
    medication_instructions: str = Field(min_length=1, max_length=4000)
    care_notes: str = Field(min_length=2, max_length=4000)
    follow_up_date: str | None = Field(default=None, max_length=30)


class ConsultationResponse(BaseModel):
    id: str
    patient_id: str
    patient_name: str
    worker_id: str
    worker_name: str
    language: str
    reported_symptoms: str
    report_explanation: str
    medication_instructions: str
    care_notes: str
    follow_up_date: str | None
    is_demo_record: str
    disclaimer: str
    created_at: datetime


DEMO_DISCLAIMER = (
    "Demo & care-communication record only: Not an independent medical "
    "prescription or clinical diagnosis. Always verify medicines and doses "
    "with a qualified, authorized clinician."
)


def _require_verified_worker(user: User) -> None:
    if (
        user.role != UserRole.HEALTHCARE_WORKER
        or not user.is_active
        or user.approval_status != "approved"
    ):
        raise HTTPException(
            status_code=403,
            detail="Approved and active healthcare worker access is required.",
        )


def _verify_worker_patient_relationship(
    db: Session, worker_id: str, patient_id: str
) -> User:
    patient = (
        db.query(User)
        .filter(
            User.id == patient_id,
            User.role == UserRole.PATIENT,
            User.is_active.is_(True),
            User.approval_status == "approved",
        )
        .first()
    )
    if patient is None:
        raise HTTPException(status_code=404, detail="Patient account not found.")

    assignment = (
        db.query(PatientAssignment)
        .filter(
            PatientAssignment.patient_id == patient_id,
            PatientAssignment.worker_id == worker_id,
            PatientAssignment.is_active.is_(True),
        )
        .first()
    )
    if assignment is None:
        raise HTTPException(
            status_code=403,
            detail="This patient is not actively assigned to you.",
        )

    access = (
        db.query(WorkerPatientAccess)
        .filter(
            WorkerPatientAccess.patient_id == patient_id,
            WorkerPatientAccess.worker_id == worker_id,
            WorkerPatientAccess.is_active.is_(True),
        )
        .first()
    )
    if access is None:
        raise HTTPException(
            status_code=403,
            detail="Active patient consent is required to access or create care plans.",
        )

    return patient


def _to_response(
    record: ConsultationRecord, patient_name: str, worker_name: str
) -> ConsultationResponse:
    return ConsultationResponse(
        id=record.id,
        patient_id=record.patient_id,
        patient_name=patient_name,
        worker_id=record.worker_id,
        worker_name=worker_name,
        language=record.language,
        reported_symptoms=record.reported_symptoms,
        report_explanation=record.report_explanation,
        medication_instructions=record.medication_instructions,
        care_notes=record.care_notes,
        follow_up_date=record.follow_up_date,
        is_demo_record=record.is_demo_record,
        disclaimer=DEMO_DISCLAIMER,
        created_at=record.created_at,
    )


@router.post("", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
def create_consultation(
    payload: ConsultationCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_verified_worker(current_user)
    patient = _verify_worker_patient_relationship(
        db, current_user.id, payload.patient_id
    )

    record = ConsultationRecord(
        patient_id=patient.id,
        worker_id=current_user.id,
        language=payload.language,
        reported_symptoms=payload.reported_symptoms.strip(),
        report_explanation=payload.report_explanation.strip(),
        medication_instructions=payload.medication_instructions.strip(),
        care_notes=payload.care_notes.strip(),
        follow_up_date=(
            payload.follow_up_date.strip() if payload.follow_up_date else None
        ),
        is_demo_record="demo",
        created_at=datetime.now(timezone.utc),
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return _to_response(record, patient.full_name, current_user.full_name)


@router.get("/patient/{patient_id}", response_model=list[ConsultationResponse])
def list_consultations_for_worker(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_verified_worker(current_user)
    patient = _verify_worker_patient_relationship(db, current_user.id, patient_id)

    records = (
        db.query(ConsultationRecord)
        .filter(
            ConsultationRecord.patient_id == patient_id,
            ConsultationRecord.worker_id == current_user.id,
        )
        .order_by(ConsultationRecord.created_at.desc())
        .all()
    )
    return [_to_response(r, patient.full_name, current_user.full_name) for r in records]


@router.get("/my-records", response_model=list[ConsultationResponse])
def list_my_patient_consultations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != UserRole.PATIENT or not current_user.is_active:
        raise HTTPException(
            status_code=403,
            detail="An active patient account is required.",
        )

    rows = (
        db.query(ConsultationRecord, User)
        .join(User, User.id == ConsultationRecord.worker_id)
        .filter(ConsultationRecord.patient_id == current_user.id)
        .order_by(ConsultationRecord.created_at.desc())
        .all()
    )
    return [
        _to_response(record, current_user.full_name, worker.full_name)
        for record, worker in rows
    ]