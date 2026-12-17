
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.health_content_submission import HealthContentSubmission

from app.services.health_education_service import (
    get_health_education,
)

router = APIRouter(
    prefix="/health-education",
    tags=["Health Education"],
)


@router.get("")
def list_health_education(
    category: Literal[
        "maternal_health",
        "child_health",
        "elderly_care",
        "general_health",
    ] | None = Query(default=None),
    language: Literal["en", "te", "hi"] = "en",
    db: Session = Depends(get_db),
):
    try:
        records = get_health_education(category, language)
        statement = select(HealthContentSubmission).where(
            HealthContentSubmission.status == "approved",
            HealthContentSubmission.is_published.is_(True),
        ).order_by(HealthContentSubmission.created_at.desc())
        if category:
            statement = statement.where(HealthContentSubmission.category == category)
        for item in db.scalars(statement).all():
            same_language = item.language == language
            records.append({
                "id": f"worker-{item.id}",
                "category": item.category,
                "title": item.title,
                "summary": item.summary,
                "key_points": [line.strip() for line in item.content.splitlines() if line.strip()] or [item.content],
                "seek_help": ["For personal medical concerns, speak with a qualified healthcare professional."],
                "source": {"title": "Reference source", "url": item.source_url},
                "language": item.language,
                "translation_review_status": "not_required" if same_language else "not_available",
                "content_origin": "healthcare_worker_submission",
                "admin_reviewed_for_publication": True,
            })
        return records
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Health education content is unavailable.",
        )
