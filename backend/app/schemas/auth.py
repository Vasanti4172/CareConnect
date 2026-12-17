
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

from app.models.user import UserRole


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    role: UserRole = UserRole.PATIENT

    mobile_number: str = Field(
        min_length=10, max_length=10, pattern=r"^[6-9][0-9]{9}$"
    )

    state: str | None = Field(default=None, max_length=100)
    district: str | None = Field(default=None, max_length=100)
    mandal: str | None = Field(default=None, max_length=100)
    village: str | None = Field(default=None, max_length=120)

    health_information: str | None = Field(
        default=None, max_length=1000
    )

    qualification: str | None = Field(default=None, max_length=200)
    organization: str | None = Field(default=None, max_length=200)
    service_area: str | None = Field(default=None, max_length=300)

    preferred_language: str = Field(
        default="en",
        pattern="^(en|te|hi|ta|ml)$",
    )

    @model_validator(mode="after")
    def validate_role_details(self):
        if self.role == UserRole.PATIENT:
            required_fields = {
                "state": self.state,
                "district": self.district,
                "mandal": self.mandal,
                "village": self.village,
            }
        elif self.role == UserRole.HEALTHCARE_WORKER:
            required_fields = {
                "qualification": self.qualification,
                "service_area": self.service_area,
            }
        else:
            return self

        missing = [name for name, value in required_fields.items() if not value or not value.strip()]
        if missing:
            raise ValueError(
                "Please complete the required role-specific fields: "
                + ", ".join(missing)
            )
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    role: UserRole
    preferred_language: str

    mobile_number: str | None = None
    state: str | None = None
    district: str | None = None
    mandal: str | None = None
    village: str | None = None

    health_information: str | None = None
    qualification: str | None = None
    organization: str | None = None
    service_area: str | None = None

    approval_status: str
    is_active: bool
    is_verified: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse
