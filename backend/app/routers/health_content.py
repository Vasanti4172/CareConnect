from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.health_content_submission import HealthContentSubmission
from app.models.user import User, UserRole
from app.schemas.health_content import (
    HealthContentReviewRequest,
    HealthContentSubmissionCreate,
)

router = APIRouter(tags=["Healthcare Worker Educational Content"])


def require_worker(user: User) -> None:
    if (
        user.role != UserRole.HEALTHCARE_WORKER
        or not user.is_active
        or user.approval_status != "approved"
    ):
        raise HTTPException(403, "Approved active healthcare worker access is required.")


def require_admin(user: User) -> None:
    if user.role != UserRole.ADMIN or not user.is_active:
        raise HTTPException(403, "Active administrator access is required.")


def serialize_submission(item: HealthContentSubmission) -> dict:
    return {
        "id": item.id,
        "title": item.title,
        "category": item.category,
        "language": item.language,
        "summary": item.summary,
        "content": item.content,
        "source_url": item.source_url,
        "status": item.status,
        "is_published": item.is_published,
        "reviewer_note": item.reviewer_note,
        "created_at": item.created_at,
        "reviewed_at": item.reviewed_at,
    }


@router.post("/worker/health-content", status_code=201)
def submit_health_content(
    payload: HealthContentSubmissionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_worker(current_user)
    item = HealthContentSubmission(
        submitted_by=current_user.id,
        title=payload.title.strip(),
        category=payload.category,
        language=payload.language,
        summary=payload.summary.strip(),
        content=payload.content.strip(),
        source_url=str(payload.source_url),
        status="pending",
        is_published=False,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return serialize_submission(item)


@router.get("/worker/health-content")
def list_my_health_content(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_worker(current_user)
    items = db.scalars(
        select(HealthContentSubmission)
        .where(HealthContentSubmission.submitted_by == current_user.id)
        .order_by(HealthContentSubmission.created_at.desc())
    ).all()
    return [serialize_submission(item) for item in items]


@router.get("/admin/health-content")
def list_health_content_for_review(
    status_filter: Literal["pending", "approved", "rejected", "all"] = Query(default="pending", alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    statement = select(HealthContentSubmission).order_by(HealthContentSubmission.created_at.asc())
    if status_filter != "all":
        statement = statement.where(HealthContentSubmission.status == status_filter)
    items = db.scalars(statement).all()
    output = []
    for item in items:
        record = serialize_submission(item)
        submitter = db.get(User, item.submitted_by)
        record["submitted_by_name"] = submitter.full_name if submitter else "Former user"
        record["submitted_by_email"] = submitter.email if submitter else ""
        output.append(record)
    return output


@router.patch("/admin/health-content/{submission_id}/review")
def review_health_content(
    submission_id: str,
    payload: HealthContentReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)
    item = db.get(HealthContentSubmission, submission_id)
    if item is None:
        raise HTTPException(404, "Health content submission not found.")
    item.status = "approved" if payload.approved else "rejected"
    item.is_published = bool(payload.approved)
    item.reviewer_note = payload.reviewer_note
    item.reviewed_by = current_user.id
    item.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(item)
    return serialize_submission(item)
