
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.security import (
    create_access_token,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.models.user import User, UserRole
from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db),
):
    if data.role == UserRole.ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Administrator registration is not permitted.",
        )

    email = str(data.email).lower()

    mobile_number = data.mobile_number.strip()
    existing_email = db.scalar(
        select(User).where(func.lower(User.email) == email)
    )
    if existing_email:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    existing_mobile = db.scalar(
        select(User).where(User.mobile_number == mobile_number)
    )
    if existing_mobile:
        raise HTTPException(status_code=409, detail="An account with this mobile number already exists.")

    user = User(
        full_name=data.full_name.strip(),
        email=email,
        hashed_password=hash_password(data.password),
        role=data.role,
        mobile_number=mobile_number,
        state=data.state,
        district=data.district,
        mandal=data.mandal,
        village=data.village,
        health_information=(
            data.health_information
            if data.role == UserRole.PATIENT else None
        ),
        qualification=(
            data.qualification
            if data.role == UserRole.HEALTHCARE_WORKER else None
        ),
        organization=(
            data.organization
            if data.role == UserRole.HEALTHCARE_WORKER else None
        ),
        service_area=(
            data.service_area
            if data.role == UserRole.HEALTHCARE_WORKER else None
        ),
        preferred_language=data.preferred_language,
        approval_status="pending",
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

    return user

@router.post("/login", response_model=TokenResponse)
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    user = db.scalar(
        select(User).where(
            User.email == str(data.email).lower()
        )
    )

    if (
        user is None
        or not verify_password(data.password, user.hashed_password)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is currently inactive. Contact the administrator.",
        )

    if user.approval_status == "pending":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your registration is awaiting administrator approval.",
        )

    if user.approval_status == "rejected":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your registration was not approved. Contact the administrator.",
        )

    if user.approval_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account cannot currently access CareConnect.",
        )

    token, expires_in = create_access_token(user.id)

    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=user,
    )
@router.get(
    "/me",
    response_model=UserResponse,
)
def get_profile(
    current_user: User = Depends(get_current_user),
):
    return current_user

class LanguagePreferenceRequest(BaseModel):
    preferred_language: str = Field(pattern="^(en|te|hi|ta|ml)$")

@router.patch("/preferences/language", response_model=UserResponse)
def update_language_preference(
    data: LanguagePreferenceRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.preferred_language = data.preferred_language
    db.commit()
    db.refresh(current_user)
    return current_user
