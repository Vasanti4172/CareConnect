
import re
from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.medication_reminder import (
    MedicationLog,
    MedicationReminder,
)
from app.schemas.medication import (
    MedicationLogCreate,
    MedicationReminderCreate,
    MedicationReminderUpdate,
)




def _get_reminder_times(reminder: MedicationReminder) -> list[str]:
    raw_times = reminder.reminder_times or []
    if not isinstance(raw_times, list):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This medication schedule has an unsupported time format. Please edit the schedule.",
        )

    normalized = []
    for item in raw_times:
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
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="A stored reminder time has an unsupported format. Please edit this schedule.",
                )
            value = str(value).strip()
        else:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A stored reminder time has an unsupported format. Please edit this schedule.",
            )

        if not re.fullmatch(r"^(?:[01]\d|2[0-3]):[0-5]\d$", value):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A stored reminder time is invalid. Please edit this schedule.",
            )

        normalized.append(value)

    return normalized


def create_reminder(
    db: Session,
    user_id: str,
    data: MedicationReminderCreate,
):
    reminder = MedicationReminder(
        user_id=user_id,
        medicine_name=data.medicine_name,
        instructions=data.instructions,
        reminder_times=data.reminder_times,
        start_date=data.start_date,
        end_date=data.end_date,
    )

    db.add(reminder)
    db.commit()
    db.refresh(reminder)

    return reminder


def list_reminders(db: Session, user_id: str):
    return (
        db.query(MedicationReminder)
        .filter(MedicationReminder.user_id == user_id)
        .order_by(MedicationReminder.created_at.desc())
        .all()
    )


def get_owned_reminder(
    db: Session,
    user_id: str,
    reminder_id: str,
):
    reminder = (
        db.query(MedicationReminder)
        .filter(
            MedicationReminder.id == reminder_id,
            MedicationReminder.user_id == user_id,
        )
        .first()
    )

    if reminder is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medication reminder not found.",
        )

    return reminder


def update_reminder(
    db: Session,
    user_id: str,
    reminder_id: str,
    data: MedicationReminderUpdate,
):
    reminder = get_owned_reminder(db, user_id, reminder_id)

    updates = data.model_dump(exclude_unset=True)

    new_start = updates.get("start_date", reminder.start_date)
    new_end = updates.get("end_date", reminder.end_date)

    if new_end is not None and new_end < new_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="End date cannot be earlier than start date.",
        )

    for field, value in updates.items():
        setattr(reminder, field, value)

    db.commit()
    db.refresh(reminder)

    return reminder


def delete_reminder(
    db: Session,
    user_id: str,
    reminder_id: str,
):
    reminder = get_owned_reminder(db, user_id, reminder_id)

    db.delete(reminder)
    db.commit()

    return {"message": "Medication reminder deleted successfully."}


def create_medication_log(
    db: Session,
    user_id: str,
    reminder_id: str,
    data: MedicationLogCreate,
):
    reminder = get_owned_reminder(db, user_id, reminder_id)

    if not reminder.is_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This medication schedule is inactive.",
        )

    scheduled = data.scheduled_for

    # Require an explicit timezone from the frontend.
    if scheduled.tzinfo is None or scheduled.utcoffset() is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Scheduled date and time must include a timezone.",
        )

    # Validate the patient's local scheduled date.
    scheduled_local_date = scheduled.date()

    if scheduled_local_date < reminder.start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Reminder date is before the schedule start date.",
        )

    if reminder.end_date and scheduled_local_date > reminder.end_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Reminder date is after the schedule end date.",
        )

    scheduled_time = scheduled.strftime("%H:%M")

    if scheduled_time not in _get_reminder_times(reminder):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Time does not match a configured reminder time.",
        )

    # Do not allow patients to record a future occurrence.
    scheduled_utc = scheduled.astimezone(timezone.utc)
    current_utc = datetime.now(timezone.utc)

    if scheduled_utc > current_utc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A future medication dose cannot be recorded yet.",
        )

    log = MedicationLog(
        reminder_id=reminder.id,
        scheduled_for=scheduled,
        status=data.status,
        note=data.note,
    )

    db.add(log)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A log already exists for this scheduled reminder.",
        )

    db.refresh(log)

    return log

def list_medication_logs(
    db: Session,
    user_id: str,
    reminder_id: str,
):
    reminder = get_owned_reminder(db, user_id, reminder_id)

    return (
        db.query(MedicationLog)
        .filter(MedicationLog.reminder_id == reminder.id)
        .order_by(MedicationLog.scheduled_for.desc())
        .all()
    )
