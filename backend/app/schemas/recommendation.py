from typing import Literal

from pydantic import BaseModel, Field


RecommendationTopic = Literal[
    "maternal_health",
    "child_health",
    "elderly_care",
]

SupportedLanguage = Literal["en", "te", "hi"]


class RecommendationRequest(BaseModel):
    topics: list[RecommendationTopic] = Field(
        min_length=1,
        max_length=3,
    )
    language: SupportedLanguage = "en"


class RecommendationItem(BaseModel):
    content_id: str
    category: str
    title: str
    reason: str


class RecommendationResponse(BaseModel):
    recommendations: list[RecommendationItem]
    notice: str