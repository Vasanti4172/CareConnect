
from typing import Literal
from fastapi import APIRouter, HTTPException, status

from app.services.emergency_service import (
    get_emergency_information,
)

router = APIRouter(
    prefix="/emergency",
    tags=["Emergency Assistance"],
)


@router.get("")
def emergency_information(
    language: Literal["en", "te", "hi", "ta", "ml"] = "en",
):
    try:
        if language in {"ta", "ml"}:
            result = get_emergency_information("en")
            result["language"] = language
            result["translation_review_status"] = "english_fallback_not_translated"
            result["safety_notice"] = "Emergency instructions are shown in English because a reviewed translation is not yet available. Call 112 for immediate danger."
            return result
        return get_emergency_information(language)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Emergency information is unavailable.",
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
