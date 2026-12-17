from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Literal
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User, UserRole
from app.models.worker_patient_access import WorkerPatientAccess
from app.models.patient_assignment import PatientAssignment
from app.models.caregiver_notification import CaregiverNotification
router = APIRouter(tags=["Patient-Caregiver Notifications"])
class PatientAlertRequest(BaseModel):
    message: str = Field(default="I need assistance. Please contact me.", min_length=5, max_length=240)
    event_type: Literal["patient_help_request", "medication_alert"] = "patient_help_request"
def _patient(u):
    if u.role != UserRole.PATIENT or not u.is_active or u.approval_status != "approved": raise HTTPException(403,"An approved active patient account is required.")
def _worker(u):
    if u.role != UserRole.HEALTHCARE_WORKER or not u.is_active or u.approval_status != "approved": raise HTTPException(403,"An approved active healthcare worker account is required.")
def create_alerts(db: Session, patient_id: str, event_type: str, message: str) -> int:
    accesses=db.scalars(select(WorkerPatientAccess).where(WorkerPatientAccess.patient_id==patient_id,WorkerPatientAccess.is_active.is_(True),WorkerPatientAccess.caregiver_alerts_enabled.is_(True))).all()
    count=0
    for a in accesses:
        assignment=db.scalar(select(PatientAssignment).where(PatientAssignment.patient_id==patient_id,PatientAssignment.worker_id==a.worker_id,PatientAssignment.is_active.is_(True)))
        worker=db.get(User,a.worker_id)
        if assignment and worker and worker.role==UserRole.HEALTHCARE_WORKER and worker.is_active and worker.approval_status=="approved":
            db.add(CaregiverNotification(patient_id=patient_id,worker_id=worker.id,event_type=event_type,message=message[:300])); count+=1
    return count
@router.get("/patient/caregiver-alert-preferences")
def get_preferences(db: Session=Depends(get_db), user: User=Depends(get_current_user)):
    _patient(user); rows=db.scalars(select(WorkerPatientAccess).where(WorkerPatientAccess.patient_id==user.id)).all()
    return [{"access_id":r.id,"worker_id":r.worker_id,"enabled":r.caregiver_alerts_enabled,"active":r.is_active} for r in rows]
@router.patch("/patient/worker-access/{access_id}/caregiver-alerts")
def set_preferences(access_id: str, payload: dict, db: Session=Depends(get_db), user: User=Depends(get_current_user)):
    _patient(user); row=db.scalar(select(WorkerPatientAccess).where(WorkerPatientAccess.id==access_id,WorkerPatientAccess.patient_id==user.id))
    if not row or not row.is_active: raise HTTPException(404,"Active healthcare-worker access was not found.")
    if not isinstance(payload.get("enabled"),bool): raise HTTPException(422,"enabled must be true or false.")
    row.caregiver_alerts_enabled=payload["enabled"]; db.commit(); return {"enabled":row.caregiver_alerts_enabled}
@router.post("/patient/caregiver-alerts",status_code=201)
def send_patient_alert(payload: PatientAlertRequest, db: Session=Depends(get_db), user: User=Depends(get_current_user)):
    _patient(user); count=create_alerts(db,user.id,payload.event_type,payload.message)
    if not count: raise HTTPException(409,"No assigned worker has caregiver alerts enabled. Enable alerts in My Healthcare Team first.")
    db.commit(); return {"message":"Your alert was sent to your consented, assigned healthcare worker(s).","recipients":count}
@router.get("/worker/caregiver-alerts")
def list_alerts(db: Session=Depends(get_db), user: User=Depends(get_current_user)):
    _worker(user); rows=db.scalars(select(CaregiverNotification).where(CaregiverNotification.worker_id==user.id).order_by(CaregiverNotification.created_at.desc()).limit(100)).all(); out=[]
    for r in rows:
        patient=db.get(User,r.patient_id); out.append({"id":r.id,"patient_name":patient.full_name if patient else "Patient","event_type":r.event_type,"message":r.message,"is_read":r.is_read,"created_at":r.created_at})
    return out
@router.patch("/worker/caregiver-alerts/{notification_id}/read")
def mark_read(notification_id: str, db: Session=Depends(get_db), user: User=Depends(get_current_user)):
    _worker(user); row=db.scalar(select(CaregiverNotification).where(CaregiverNotification.id==notification_id,CaregiverNotification.worker_id==user.id))
    if not row: raise HTTPException(404,"Notification not found.")
    row.is_read=True; row.read_at=datetime.now(timezone.utc); db.commit(); return {"message":"Notification marked as read."}
