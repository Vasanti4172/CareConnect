
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent

class Settings(BaseSettings):
    APP_NAME: str = "CareConnect"
    APP_ENV: str = "development"
    DEBUG: bool = True

    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str

    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Dhanvi AI HealthBot (provider credentials stay on the backend).
    CHATBOT_PROVIDER: str = "groq"
    CHATBOT_MODEL: str = "qwen/qwen3.8-27b"
    GROQ_API_KEY: str | None = None
    CHATBOT_TIMEOUT_SECONDS: int = 30

    # Optional provider integrations; credentials remain backend-only.
    SARVAM_API_KEY: str | None = None
    SARVAM_STT_MODEL: str = "saaras:v3"
    SARVAM_TTS_MODEL: str = "bulbul:v3"
    SARVAM_TRANSLATE_MODEL: str = "sarvam-translate:v1"
    SARVAM_TIMEOUT_SECONDS: int = 45
    GOOGLE_VISION_API_KEY: str | None = None
    GOOGLE_VISION_TIMEOUT_SECONDS: int = 45
    GEMINI_API_KEY: str | None = None
    GEMINI_OCR_MODEL: str = "gemini-3.6-flash"

    # Optional email delivery for password-reset OTP. Keep credentials backend-only.
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_FROM: str | None = None
    FRONTEND_ORIGINS: str = (
        "http://127.0.0.1:5500,"
        "http://localhost:5500"
    )

    model_config = SettingsConfigDict(
        # Support both legacy project-root .env and backend/.env.
        # backend/.env is loaded last and therefore takes precedence.
        env_file=(PROJECT_ROOT / ".env", BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.FRONTEND_ORIGINS.split(",")
            if origin.strip()
        ]

settings = Settings()