import hashlib
import hmac
import secrets
import logging
import json

from datetime import datetime, timedelta, timezone
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import get_db
from app.models.user import User
from app.models.password_reset_otp import PasswordResetOTP

router = APIRouter(
    prefix="/auth/password-reset",
    tags=["Password Reset OTP"],
)

logger = logging.getLogger(__name__)


class RequestOTP(BaseModel):
    email: EmailStr


class ConfirmReset(BaseModel):
    email: EmailStr
    otp: str = Field(pattern=r"^[0-9]{6}$")
    new_password: str = Field(min_length=8, max_length=128)


def digest(code: str) -> str:
    return hmac.new(
        settings.JWT_SECRET_KEY.encode(),
        code.encode(),
        hashlib.sha256,
    ).hexdigest()


def send_email(to: str, code: str):
    api_key = settings.BREVO_API_KEY
    sender_email = settings.BREVO_SENDER_EMAIL

    if not api_key or not sender_email:
        raise HTTPException(
            status_code=503,
            detail="Email service is not configured.",
        )

    payload = {
        "sender": {
            "name": settings.BREVO_SENDER_NAME,
            "email": sender_email,
        },
        "to": [{"email": to}],
        "subject": "CareConnect password reset code",
        "textContent": (
            f"Your CareConnect password reset code is {code}. "
            "It expires in 10 minutes. Do not share this code."
        ),
    }

    request = Request(
        "https://api.brevo.com/v3/smtp/email",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "accept": "application/json",
            "api-key": api_key,
            "content-type": "application/json",
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=20) as response:
            if response.status not in (200, 201, 202):
                raise RuntimeError(
                    f"Unexpected Brevo status: {response.status}"
                )

    except HTTPError as exc:
        error_body = exc.read().decode(
            "utf-8",
            errors="replace",
        )
        logger.error(
            "Brevo rejected password reset email. Status=%s Response=%s",
            exc.code,
            error_body,
        )
        raise HTTPException(
            status_code=503,
            detail="Could not send reset email. Check email provider configuration.",
        ) from exc

    except (URLError, TimeoutError, OSError) as exc:
        logger.error("Brevo connection failed: %s", str(exc))
        raise HTTPException(
            status_code=503,
            detail="Email service is temporarily unavailable.",
        ) from exc

    except Exception:
        logger.exception("Unexpected password reset email error")
        raise HTTPException(
            status_code=503,
            detail="Could not send reset email.",
        )


@router.post("/request")
def request_otp(
    data: RequestOTP,
    db: Session = Depends(get_db),
):
    if not settings.BREVO_API_KEY or not settings.BREVO_SENDER_EMAIL:
        raise HTTPException(
            status_code=503,
            detail="Email OTP is not configured.",
        )

    email = str(data.email).strip().lower()

    user = db.scalar(
        select(User).where(User.email == email)
    )

    if not user:
        return {
            "message": (
                "If the account exists, a reset code will be sent "
                "to its registered email."
            )
        }

    now = datetime.now(timezone.utc)

    last = db.scalar(
        select(PasswordResetOTP)
        .where(
            PasswordResetOTP.user_id == user.id,
            PasswordResetOTP.used_at.is_(None),
        )
        .order_by(PasswordResetOTP.created_at.desc())
    )

    if last and (now - last.created_at).total_seconds() < 60:
        raise HTTPException(
            status_code=429,
            detail="Please wait one minute before requesting another code.",
        )

    code = f"{secrets.randbelow(1000000):06d}"

    row = PasswordResetOTP(
        user_id=user.id,
        code_hash=digest(code),
        expires_at=now + timedelta(minutes=10),
    )

    db.add(row)
    db.commit()

    try:
        send_email(user.email, code)

    except Exception:
        db.delete(row)
        db.commit()
        raise

    return {
        "message": (
            "A password reset code has been sent to the registered email. "
            "It expires in 10 minutes."
        )
    }


@router.post("/confirm")
def confirm_reset(
    data: ConfirmReset,
    db: Session = Depends(get_db),
):
    email = str(data.email).strip().lower()

    user = db.scalar(
        select(User).where(User.email == email)
    )

    if not user:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired reset code.",
        )

    row = db.scalar(
        select(PasswordResetOTP)
        .where(
            PasswordResetOTP.user_id == user.id,
            PasswordResetOTP.used_at.is_(None),
        )
        .order_by(PasswordResetOTP.created_at.desc())
    )

    now = datetime.now(timezone.utc)

    if (
        not row
        or row.expires_at < now
        or row.attempts >= 5
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired reset code.",
        )

    if not hmac.compare_digest(
        row.code_hash,
        digest(data.otp),
    ):
        row.attempts += 1
        db.commit()

        raise HTTPException(
            status_code=400,
            detail="Invalid or expired reset code.",
        )

    row.used_at = now
    user.hashed_password = hash_password(data.new_password)

    db.commit()

    return {
        "message": (
            "Password updated successfully. "
            "Sign in using your new password."
        )
    }
