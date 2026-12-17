
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.base import Base
from app.db.session import engine

# Import models before initializing database metadata.
from app.models import User  # noqa: F401
from app.models.worker_patient_access import WorkerPatientAccess  # noqa: F401
from app.routers import auth, health
from app.routers import documents
from app.routers import processing
from app.routers import medical_analysis
from app.routers import language
from app.routers import health_knowledge
from app.routers import medications
from app.routers import emergency
from app.routers import health_education
from app.routers import recommendations
from app.routers import chatbot
from app.routers import worker, admin
from app.routers import care_team
from app.routers import voice
from app.routers import health_content
from app.routers import caregiver_notifications, facilities, password_reset

# Import models before initializing database metadata.
from app.models import User  # noqa: F401
from app.models.worker_patient_access import WorkerPatientAccess  # noqa: F401
from app.models.consultation import ConsultationRecord  # noqa: F401
from app.routers import caregiver_notifications, facilities, password_reset, consultations

FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create missing tables for a new demo database. This does not alter existing
    # columns; use the SQL migration files for upgrades to an existing database.
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "Multilingual healthcare assistance platform "
        "for accessible medical communication."
    ),
    version="1.0.0",
    debug=settings.DEBUG,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(
    health.router,
    prefix=settings.API_V1_PREFIX,
)

app.include_router(
    auth.router,
    prefix=settings.API_V1_PREFIX,
)
app.include_router(documents.router, prefix=settings.API_V1_PREFIX)
app.include_router(processing.router, prefix=settings.API_V1_PREFIX)
app.include_router(
    medical_analysis.router,
    prefix=settings.API_V1_PREFIX,
)
app.include_router(
    language.router,
    prefix=settings.API_V1_PREFIX,
)
app.include_router(
    health_knowledge.router,
    prefix=settings.API_V1_PREFIX,
)
app.include_router(medications.router, prefix=settings.API_V1_PREFIX)
app.include_router(emergency.router, prefix=settings.API_V1_PREFIX)
app.include_router(health_education.router, prefix=settings.API_V1_PREFIX)
app.include_router(recommendations.router, prefix=settings.API_V1_PREFIX)
app.include_router(chatbot.router, prefix=settings.API_V1_PREFIX)
app.include_router(
    worker.router,
    prefix=settings.API_V1_PREFIX,
)

app.include_router(
    admin.router,
    prefix=settings.API_V1_PREFIX,
)
app.include_router(care_team.router, prefix=settings.API_V1_PREFIX)
app.include_router(consultations.router, prefix=settings.API_V1_PREFIX)

@app.get("/")
def root():
    index_file = FRONTEND_DIR / "index.html"
    if index_file.is_file():
        return FileResponse(index_file)
    return {
        "message": "CareConnect API is running.",
        "documentation": "/docs",
        "status": "running",
    }
app.include_router(voice.router, prefix=settings.API_V1_PREFIX)

app.include_router(health_content.router, prefix=settings.API_V1_PREFIX)

app.include_router(caregiver_notifications.router, prefix=settings.API_V1_PREFIX)
app.include_router(facilities.router, prefix=settings.API_V1_PREFIX)
app.include_router(password_reset.router, prefix=settings.API_V1_PREFIX)



# Serve the PWA and API from one HTTPS origin. Keep this mount last so API
# routes, /docs and /openapi.json are matched before static-file fallback.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
