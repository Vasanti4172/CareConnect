
import re
from datetime import date, datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

class MedicationReminderCreate(BaseModel):
    medicine_name: str = Field(
        min_length=1,
        max_length=150,
    )

    instructions: str | None = Field(
        default=None,
        max_length=2000,
    )

    reminder_times: list[str] = Field(
        min_length=1,
        max_length=8,
    )

    start_date: date
    end_date: date | None = None

    @field_validator("medicine_name")
    @classmethod
    def validate_medicine_name(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Medicine name cannot be empty.")

        return value

    @field_validator("reminder_times")
    @classmethod
    def validate_reminder_times(
        cls,
        values: list[str],
    ) -> list[str]:
        pattern = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")

        cleaned = []

        for value in values:
            if not pattern.fullmatch(value):
                raise ValueError(
                    "Reminder times must use HH:MM format."
                )

            if value in cleaned:
                raise ValueError(
                    "Duplicate reminder times are not allowed."
                )

            cleaned.append(value)

        return cleaned

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date and self.end_date < self.start_date:
            raise ValueError(
                "End date cannot be earlier than start date."
            )

        return self

class MedicationReminderUpdate(BaseModel):
    medicine_name: str | None = Field(
        default=None,
        min_length=1,
        max_length=150,
    )

    instructions: str | None = Field(
        default=None,
        max_length=2000,
    )

    reminder_times: list[str] | None = Field(
        default=None,
        min_length=1,
        max_length=8,
    )

    start_date: date | None = None
    end_date: date | None = None
    is_active: bool | None = None

    @field_validator("medicine_name")
    @classmethod
    def validate_medicine_name(cls, value):
        if value is None:
            return value

        value = value.strip()

        if not value:
            raise ValueError("Medicine name cannot be empty.")

        return value

    @field_validator("reminder_times")
    @classmethod
    def validate_reminder_times(cls, values):
        if values is None:
            return values

        pattern = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")

        if any(not pattern.fullmatch(value) for value in values):
            raise ValueError(
                "Reminder times must use HH:MM format."
            )

        if len(values) != len(set(values)):
            raise ValueError(
                "Duplicate reminder times are not allowed."
            )

        return values

class MedicationReminderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    medicine_name: str
    instructions: str | None
    reminder_times: list[str]
    start_date: date
    end_date: date | None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    @field_validator("reminder_times", mode="before")
    @classmethod
    def normalize_legacy_reminder_times(cls, values):
        if not isinstance(values, list):
            raise ValueError("Reminder times must be a list.")

        normalized = []

        for item in values:
            if isinstance(item, str):
                value = item.strip()
            elif isinstance(item, dict):
                value = (
                    item.get("time")
                    or item.get("reminder_time")
                    or item.get("value")
                    or item.get("label")
                )
                if value is None and "hour" in item and "minute" in item:
                    value = f"{int(item['hour']):02d}:{int(item['minute']):02d}"
                if value is None:
                    raise ValueError(
                        "A stored reminder time has an unsupported format. "
                        "Please edit that medication schedule."
                    )
                value = str(value).strip()
            else:
                raise ValueError(
                    "A stored reminder time has an unsupported format. "
                    "Please edit that medication schedule."
                )

            if not re.fullmatch(r"^(?:[01]\d|2[0-3]):[0-5]\d$", value):
                raise ValueError(
                    "Stored reminder times must use HH:MM format. "
                    "Please edit that medication schedule."
                )

            normalized.append(value)

        return normalized

class MedicationLogCreate(BaseModel):
    scheduled_for: datetime

    status: Literal["taken", "missed", "skipped"]

    note: str | None = Field(
        default=None,
        max_length=300,
    )

class MedicationLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    reminder_id: str
    scheduled_for: datetime
    status: str
    note: str | None
    recorded_at: datetime