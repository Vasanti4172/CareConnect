import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class ConsultationRecord(Base):
    __tablename__ = "consultations"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    patient_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    worker_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )

    language: Mapped[str] = mapped_column(String(10), default="en", nullable=False)
    reported_symptoms: Mapped[str] = mapped_column(Text, nullable=False)
    report_explanation: Mapped[str] = mapped_column(Text, nullable=False)
    medication_instructions: Mapped[str] = mapped_column(Text, nullable=False)
    care_notes: Mapped[str] = mapped_column(Text, nullable=False)
    follow_up_date: Mapped[str | None] = mapped_column(String(30), nullable=True)
    is_demo_record: Mapped[str] = mapped_column(
        String(20), default="demo", nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )