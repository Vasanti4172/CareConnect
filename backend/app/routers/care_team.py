from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User, UserRole
from app.models.patient_assignment import PatientAssignment
from app.models.worker_patient_access import WorkerPatientAccess
from app.models.medical_document import MedicalDocument
from app.models.medical_document_share import MedicalDocumentShare
from app.services.document_storage import get_stored_document_path

router = APIRouter(tags=["Care Team and Document Sharing"])

def admin_only(u):
    if u.role != UserRole.ADMIN or not u.is_active: raise HTTPException(403, "Active administrator access required.")
def patient_only(u):
    if u.role != UserRole.PATIENT or not u.is_active: raise HTTPException(403, "Active patient account required.")
def worker_only(u):
    if (
        u.role != UserRole.HEALTHCARE_WORKER
        or not u.is_active
        or u.approval_status != "approved"
    ):
        raise HTTPException(
            status_code=403,
            detail="Approved active healthcare worker access required."
        )
def consented(db, patient_id, worker_id):
    return db.scalar(select(WorkerPatientAccess).where(WorkerPatientAccess.patient_id==patient_id, WorkerPatientAccess.worker_id==worker_id, WorkerPatientAccess.is_active.is_(True))) is not None

def assigned(db, patient_id, worker_id):
    return db.scalar(select(PatientAssignment).where(PatientAssignment.patient_id==patient_id, PatientAssignment.worker_id==worker_id, PatientAssignment.is_active.is_(True))) is not None

@router.get('/admin/assignable-users')
def assignable_users(db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    admin_only(u)
    patients = db.scalars(
    select(User).where(
        User.role == UserRole.PATIENT,
        User.is_active.is_(True),
        User.approval_status == "approved",
    )
    ).all()    
    workers = db.scalars(
        select(User).where(
            User.role == UserRole.HEALTHCARE_WORKER,
            User.is_active.is_(True),
            User.approval_status == "approved",
        )
    ).all()
    return {"patients":[{"id":x.id,"full_name":x.full_name,"email":x.email} for x in patients],"workers":[{"id":x.id,"full_name":x.full_name,"email":x.email} for x in workers]}

@router.post('/admin/assignments')
def create_assignment(payload: dict, db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    admin_only(u)
    patient_id, worker_id=payload.get('patient_id'), payload.get('worker_id')
    p=db.get(User, patient_id) if patient_id else None; w=db.get(User, worker_id) if worker_id else None
    if (
        not p
        or p.role != UserRole.PATIENT
        or not p.is_active
        or p.approval_status != "approved"
    ):
        raise HTTPException(404, "Approved active patient not found.")
    if (
        not w
        or w.role != UserRole.HEALTHCARE_WORKER
        or not w.is_active
        or w.approval_status != "approved"
    ):
        raise HTTPException(
        404,
        "Approved active healthcare worker not found."
    )
    row=db.scalar(select(PatientAssignment).where(PatientAssignment.patient_id==p.id, PatientAssignment.worker_id==w.id))
    if row: row.is_active=True
    else: row=PatientAssignment(patient_id=p.id, worker_id=w.id, assigned_by=u.id); db.add(row)
    db.commit(); db.refresh(row)
    return {"id":row.id,"patient_id":p.id,"patient_name":p.full_name,"worker_id":w.id,"worker_name":w.full_name,"is_active":row.is_active}

@router.get('/admin/assignments')
def list_assignments(db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    admin_only(u)
    rows=db.scalars(select(PatientAssignment).where(PatientAssignment.is_active.is_(True))).all(); out=[]
    for a in rows:
        p=db.get(User,a.patient_id); w=db.get(User,a.worker_id)
        if p and w: out.append({"id":a.id,"patient_id":p.id,"patient_name":p.full_name,"worker_id":w.id,"worker_name":w.full_name,"is_active":a.is_active})
    return out

@router.delete('/admin/assignments/{assignment_id}')
def deactivate_assignment(assignment_id: str, db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    admin_only(u); a=db.get(PatientAssignment,assignment_id)
    if not a: raise HTTPException(404,'Assignment not found.')
    a.is_active=False
    access=db.scalar(select(WorkerPatientAccess).where(
        WorkerPatientAccess.patient_id==a.patient_id,
        WorkerPatientAccess.worker_id==a.worker_id
    ))
    if access:
        access.is_active=False
        access.revoked_at=datetime.now(timezone.utc)
    shares=db.scalars(select(MedicalDocumentShare).where(
        MedicalDocumentShare.patient_id==a.patient_id,
        MedicalDocumentShare.worker_id==a.worker_id,
        MedicalDocumentShare.is_active.is_(True)
    )).all()
    for share in shares:
        share.is_active=False
    db.commit()
    return {"message":"Assignment deactivated; patient consent and document shares were also disabled."}

@router.get('/patient/assigned-workers')
def patient_workers(db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    patient_only(u); rows=db.scalars(select(PatientAssignment).where(PatientAssignment.patient_id==u.id, PatientAssignment.is_active.is_(True))).all(); out=[]
    for a in rows:
        w=db.get(User,a.worker_id)
        if (
            w
            and w.role == UserRole.HEALTHCARE_WORKER
            and w.is_active
            and w.approval_status == "approved"
        ):
            out.append({
                "id": w.id,
                "full_name": w.full_name,
                "email": w.email,
                "mobile_number": w.mobile_number,
                "preferred_language": w.preferred_language,
                "has_access": consented(db, u.id, w.id),
            })
    return out

@router.post('/patient/documents/{document_id}/share/{worker_id}')
def share_document(document_id: str, worker_id: str, db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    patient_only(u); doc=db.scalar(select(MedicalDocument).where(MedicalDocument.id==document_id,MedicalDocument.owner_id==u.id))
    w=db.get(User,worker_id)
    if not doc: raise HTTPException(404,'Document not found.')
    if (
        not w
        or w.role != UserRole.HEALTHCARE_WORKER
        or not w.is_active
        or w.approval_status != "approved"
    ):
        raise HTTPException(404, "Approved worker not found.")    
    if not assigned(db,u.id,w.id): raise HTTPException(403,'This worker is not assigned to your care team.')
    if not consented(db,u.id,w.id): raise HTTPException(403,'Grant profile access before sharing documents.')
    row=db.scalar(select(MedicalDocumentShare).where(MedicalDocumentShare.document_id==doc.id,MedicalDocumentShare.worker_id==w.id))
    if row: row.is_active=True
    else: db.add(MedicalDocumentShare(document_id=doc.id,patient_id=u.id,worker_id=w.id,is_active=True))
    db.commit(); return {"message":"Document shared with the selected healthcare worker."}

@router.delete('/patient/documents/{document_id}/share/{worker_id}')
def revoke_document(document_id: str, worker_id: str, db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    patient_only(u); row=db.scalar(select(MedicalDocumentShare).where(MedicalDocumentShare.document_id==document_id,MedicalDocumentShare.patient_id==u.id,MedicalDocumentShare.worker_id==worker_id))
    if not row: raise HTTPException(404,'Share not found.')
    row.is_active=False; db.commit(); return {"message":"Document sharing revoked."}

@router.get('/worker/patients/{patient_id}/documents')
def worker_documents(patient_id: str, db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    worker_only(u)
    patient = db.get(User, patient_id)
    if (
        not assigned(db, patient_id, u.id)
        or not consented(db, patient_id, u.id)
        or patient is None
        or not patient.is_active
        or patient.approval_status != "approved"
    ):
        raise HTTPException(403, "Patient assignment and active consent are required.")
    shares=db.scalars(select(MedicalDocumentShare).where(MedicalDocumentShare.patient_id==patient_id,MedicalDocumentShare.worker_id==u.id,MedicalDocumentShare.is_active.is_(True))).all(); out=[]
    for s in shares:
        d=db.get(MedicalDocument,s.document_id)
        if d: out.append({"id":d.id,"filename":d.original_filename,"category":d.category,"mime_type":d.mime_type,"uploaded_at":d.uploaded_at})
    return out

@router.get('/worker/documents/{document_id}/view')
def worker_view_document(document_id: str, db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    worker_only(u)
    d = db.get(MedicalDocument, document_id)
    patient = db.get(User, d.owner_id) if d else None
    if (
        not d
        or patient is None
        or not patient.is_active
        or patient.approval_status != "approved"
        or not assigned(db, d.owner_id, u.id)
        or not consented(db, d.owner_id, u.id)
    ):
        raise HTTPException(404, "Shared document not found.")
    share=db.scalar(select(MedicalDocumentShare).where(MedicalDocumentShare.document_id==d.id,MedicalDocumentShare.worker_id==u.id,MedicalDocumentShare.is_active.is_(True)))
    if not share: raise HTTPException(404,'Shared document not found.')
    return FileResponse(
        get_stored_document_path(d.storage_key),
        media_type=d.mime_type,
        filename=d.original_filename,
        content_disposition_type="inline",
        headers={"Cache-Control": "no-store"},
    )


@router.get('/patient/documents/shares')
def patient_document_shares(db: Session=Depends(get_db), u: User=Depends(get_current_user)):
    patient_only(u)
    rows=db.scalars(select(MedicalDocumentShare).where(
        MedicalDocumentShare.patient_id==u.id,
        MedicalDocumentShare.is_active.is_(True)
    )).all()
    return [{"document_id":r.document_id,"worker_id":r.worker_id,"is_active":r.is_active} for r in rows]
