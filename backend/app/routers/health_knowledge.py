from typing import Literal

from fastapi import APIRouter, Query

from app.services.knowledge_service import (
    get_symptom_guidance,
    get_health_guidance,
    search_faqs,
)

router = APIRouter(
    tags=["Symptoms and Health Knowledge"],
)


@router.get("/symptoms")
def get_symptoms(
    topic: str = Query("", max_length=60),
    language: Literal["en", "te", "hi"] = "en",
):
    return get_symptom_guidance(topic, language)


@router.get("/health-guidance")
def get_general_health_guidance(
    language: Literal["en", "te", "hi"] = "en",
):
    return get_health_guidance(language)



@router.get("/knowledge/faqs")
def get_health_faqs(
    query: str = Query("", max_length=120),
    language: Literal["en", "te", "hi"] = "en",
):
    return search_faqs(query, language)
