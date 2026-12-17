from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db  # Change this import if your existing get_db lives elsewhere.
from app.models.user import User, UserRole
from app.models.worker_patient_access import WorkerPatientAccess
from app.models.patient_assignment import PatientAssignment
from app.models.medical_document_share import MedicalDocumentShare
from app.schemas.worker_admin import WorkerAccessGrantRequest, WorkerAccessResponse, WorkerPatientResponse

router = APIRouter(tags=["Healthcare Worker Access"])


def require_patient(user: User):
    if user.role != UserRole.PATIENT or not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="An active patient account is required."
        )

def require_verified_worker(user: User):
    if (
        user.role != UserRole.HEALTHCARE_WORKER
        or not user.is_active
        or user.approval_status != "approved"
    ):
        raise HTTPException(
            status_code=403,
            detail="Approved and active healthcare worker access is required."
        )
    
@router.post("/patient/worker-access/grant", response_model=WorkerAccessResponse, status_code=status.HTTP_201_CREATED)
def grant_worker_access(payload: WorkerAccessGrantRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    require_patient(current_user)
    worker = db.query(User).filter(User.email == payload.worker_email.lower()).first()
    if (
        worker is None
        or worker.role != UserRole.HEALTHCARE_WORKER
        or not worker.is_active
        or worker.approval_status != "approved"
    ):
        raise HTTPException(
        status_code=404,
        detail="No active, approved healthcare worker was found for that email."
    )
    assignment = db.query(PatientAssignment).filter(
        PatientAssignment.patient_id == current_user.id,
        PatientAssignment.worker_id == worker.id,
        PatientAssignment.is_active.is_(True),
    ).first()
    if assignment is None:
        raise HTTPException(status_code=403, detail="You can grant access only to a healthcare worker assigned to you by the administrator.")
    access = db.query(WorkerPatientAccess).filter(WorkerPatientAccess.patient_id == current_user.id, WorkerPatientAccess.worker_id == worker.id).first()
    now = datetime.now(timezone.utc)
    if access:
        access.is_active, access.consented_at, access.revoked_at = True, now, None
        # A new consent grant must not silently restore caregiver alerts.
        access.caregiver_alerts_enabled = False
    else:
        access = WorkerPatientAccess(patient_id=current_user.id, worker_id=worker.id, is_active=True, consented_at=now)
        db.add(access)
    db.commit()
    db.refresh(access)
    return WorkerAccessResponse(id=access.id, worker_id=worker.id, worker_name=worker.full_name, worker_email=worker.email, is_active=access.is_active, consented_at=access.consented_at, revoked_at=access.revoked_at)


@router.get("/patient/worker-access", response_model=list[WorkerAccessResponse])
def list_patient_worker_access(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    require_patient(current_user)
    rows = db.query(WorkerPatientAccess, User).join(User, User.id == WorkerPatientAccess.worker_id).filter(WorkerPatientAccess.patient_id == current_user.id).order_by(WorkerPatientAccess.consented_at.desc()).all()
    return [WorkerAccessResponse(id=a.id, worker_id=u.id, worker_name=u.full_name, worker_email=u.email, is_active=a.is_active, consented_at=a.consented_at, revoked_at=a.revoked_at) for a, u in rows]


@router.delete("/patient/worker-access/{access_id}", status_code=204)
def revoke_worker_access(access_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    require_patient(current_user)
    access = db.query(WorkerPatientAccess).filter(WorkerPatientAccess.id == access_id, WorkerPatientAccess.patient_id == current_user.id).first()
    if access is None:
        raise HTTPException(status_code=404, detail="Access record not found.")
    access.is_active = False
    access.caregiver_alerts_enabled = False
    access.revoked_at = datetime.now(timezone.utc)
    # Re-consenting later must not silently restore old document shares.
    shares = db.query(MedicalDocumentShare).filter(
        MedicalDocumentShare.patient_id == current_user.id,
        MedicalDocumentShare.worker_id == access.worker_id,
        MedicalDocumentShare.is_active.is_(True),
    ).all()
    for share in shares:
        share.is_active = False
    db.commit()


@router.get("/worker/patients", response_model=list[WorkerPatientResponse])
def list_consented_patients(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    require_verified_worker(current_user)
    rows = db.query(WorkerPatientAccess, User).join(User, User.id == WorkerPatientAccess.patient_id).filter(WorkerPatientAccess.worker_id == current_user.id, WorkerPatientAccess.is_active.is_(True), User.is_active.is_(True), User.approval_status == "approved", User.role == UserRole.PATIENT).order_by(WorkerPatientAccess.consented_at.desc()).all()
    assigned_rows = []
    for access, patient in rows:
        assignment = db.query(PatientAssignment).filter(
            PatientAssignment.patient_id == patient.id,
            PatientAssignment.worker_id == current_user.id,
            PatientAssignment.is_active.is_(True),
        ).first()
        if assignment:
            assigned_rows.append(WorkerPatientResponse(
                patient_id=patient.id, full_name=patient.full_name, email=patient.email,
                preferred_language=patient.preferred_language, access_granted_at=access.consented_at
            ))
    return assigned_rows


@router.get("/worker/patients/{patient_id}", response_model=WorkerPatientResponse)
def get_consented_patient(patient_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    require_verified_worker(current_user)
    row = db.query(WorkerPatientAccess, User).join(User, User.id == WorkerPatientAccess.patient_id).filter(WorkerPatientAccess.worker_id == current_user.id, WorkerPatientAccess.patient_id == patient_id, WorkerPatientAccess.is_active.is_(True), User.is_active.is_(True), User.approval_status == "approved", User.role == UserRole.PATIENT).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Patient access is not available.")
    assignment = db.query(PatientAssignment).filter(
        PatientAssignment.patient_id == patient_id,
        PatientAssignment.worker_id == current_user.id,
        PatientAssignment.is_active.is_(True),
    ).first()
    if assignment is None:
        raise HTTPException(status_code=404, detail="Patient access is not available.")
    access, patient = row
    return WorkerPatientResponse(patient_id=patient.id, full_name=patient.full_name, email=patient.email, preferred_language=patient.preferred_language, access_granted_at=access.consented_at)
