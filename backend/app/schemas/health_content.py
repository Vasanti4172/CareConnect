from typing import Literal
from pydantic import AnyHttpUrl, BaseModel, Field, field_validator


class HealthContentSubmissionCreate(BaseModel):
    title: str = Field(min_length=4, max_length=120)
    category: Literal["maternal_health", "child_health", "elderly_care", "general_health"]
    language: Literal["en", "te", "hi"] = "en"
    summary: str = Field(min_length=10, max_length=300)
    content: str = Field(min_length=30, max_length=5000)
    source_url: AnyHttpUrl = Field(max_length=500)

    @field_validator("title", "summary", "content")
    @classmethod
    def reject_blank_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank.")
        return value


class HealthContentReviewRequest(BaseModel):
    approved: bool
    reviewer_note: str | None = Field(default=None, max_length=500)
