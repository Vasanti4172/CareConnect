
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class WorkerAccessGrantRequest(BaseModel):
    worker_email: EmailStr


class WorkerAccessResponse(BaseModel):
    id: str
    worker_id: str
    worker_name: str
    worker_email: str
    is_active: bool
    consented_at: datetime
    revoked_at: datetime | None = None


class WorkerPatientResponse(BaseModel):
    patient_id: str
    full_name: str
    email: str
    preferred_language: str
    access_granted_at: datetime


class AdminUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: str
    role: str
    preferred_language: str
    mobile_number: str | None = None
    state: str | None = None
    district: str | None = None
    mandal: str | None = None
    village: str | None = None
    qualification: str | None = None
    organization: str | None = None
    service_area: str | None = None
    health_information: str | None = None
    approval_status: str
    is_active: bool
    is_verified: bool
    created_at: datetime


class AdminUserStatusRequest(BaseModel):
    is_active: bool


class AdminUserUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    mobile_number: str | None = Field(default=None, min_length=10, max_length=10, pattern=r"^[6-9][0-9]{9}$")
    preferred_language: str | None = Field(
        default=None, pattern="^(en|te|hi|ta|ml)$"
    )
    state: str | None = Field(default=None, max_length=100)
    district: str | None = Field(default=None, max_length=100)
    mandal: str | None = Field(default=None, max_length=100)
    village: str | None = Field(default=None, max_length=120)
    health_information: str | None = Field(default=None, max_length=1000)
    qualification: str | None = Field(default=None, max_length=200)
    organization: str | None = Field(default=None, max_length=200)
    service_area: str | None = Field(default=None, max_length=300)


class AdminWorkerApprovalRequest(BaseModel):
    approved: bool


class AdminUserApprovalRequest(BaseModel):
    approved: bool
    reviewer_note: str | None = Field(default=None, max_length=500)


class AdminCreateUserRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    mobile_number: str = Field(min_length=10, max_length=10, pattern=r"^[6-9][0-9]{9}$")
    role: str

    preferred_language: str = Field(
        default="en",
        pattern="^(en|te|hi|ta|ml)$",
    )

    state: str | None = Field(default=None, max_length=100)
    district: str | None = Field(default=None, max_length=100)
    mandal: str | None = Field(default=None, max_length=100)
    village: str | None = Field(default=None, max_length=120)

    qualification: str | None = Field(default=None, max_length=200)
    organization: str | None = Field(default=None, max_length=200)
    service_area: str | None = Field(default=None, max_length=300)
    health_information: str | None = Field(default=None, max_length=1000)


    @model_validator(mode="after")
    def validate_role_details(self):
        if self.role == "patient":
            required_fields = {
                "state": self.state,
                "district": self.district,
                "mandal": self.mandal,
                "village": self.village,
            }
        elif self.role == "healthcare_worker":
            required_fields = {
                "qualification": self.qualification,
                "service_area": self.service_area,
            }
        else:
            return self

        missing = [
            name for name, value in required_fields.items()
            if not value or not value.strip()
        ]
        if missing:
            raise ValueError(
                "Please complete the required role-specific fields: "
                + ", ".join(missing)
            )
        return self


class KnowledgeReviewRequest(BaseModel):
    approved: bool
    publish: bool = True
    reviewer_note: str | None = Field(default=None, max_length=500)


class KnowledgeSourceVerificationRequest(BaseModel):
    verified: bool
    reviewer_note: str | None = Field(default=None, max_length=500)
