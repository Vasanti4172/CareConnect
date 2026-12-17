from typing import Literal

from pydantic import BaseModel, Field, field_validator


ChatRole = Literal["user", "assistant"]
ChatLanguage = Literal["en", "te", "hi", "ta", "ml"]


class ChatTurn(BaseModel):
    role: ChatRole
    content: str = Field(min_length=1, max_length=1200)


class ChatbotMessageRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    language: ChatLanguage = "en"
    history: list[ChatTurn] = Field(default_factory=list, max_length=6)

    @field_validator("message")
    @classmethod
    def clean_message(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Please enter a question.")
        return value


class ChatSource(BaseModel):
    title: str
    url: str | None = None


class ChatbotMessageResponse(BaseModel):
    answer: str
    language: ChatLanguage
    sources: list[ChatSource] = Field(default_factory=list)
    translation_notice: str | None = None
