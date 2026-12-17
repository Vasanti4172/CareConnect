import re

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_user
from app.models.user import User, UserRole
from app.schemas.chatbot import ChatbotMessageRequest, ChatbotMessageResponse
from app.services.chatbot_service import get_chatbot_response


router = APIRouter(prefix="/chatbot", tags=["Dhanvi AI HealthBot"])


@router.post("/message", response_model=ChatbotMessageResponse)
async def send_message(
    data: ChatbotMessageRequest,
    current_user: User = Depends(get_current_user),
):
    # Dhanvi is currently a patient-facing feature. Other role workflows
    # will be added separately after their authorization rules are complete.
    if current_user.role != UserRole.PATIENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Dhanvi is currently available for patient accounts only.",
        )

    # Reduce accidental disclosure of direct contact identifiers.
    contains_email = re.search(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", data.message, re.I)
    contains_mobile = re.search(r"(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)", data.message)
    if contains_email or contains_mobile:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please remove email addresses and personal contact details before sending your question.",
        )

    history = [turn.model_dump() for turn in data.history[-6:]]

    try:
        return await get_chatbot_response(
            message=data.message,
            language=data.language,
            history=history,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
