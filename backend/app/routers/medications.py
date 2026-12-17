
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_patient
from app.db.session import get_db
from app.models.user import User
from app.schemas.medication import (
    MedicationLogCreate,
    MedicationLogResponse,
    MedicationReminderCreate,
    MedicationReminderResponse,
    MedicationReminderUpdate,
)
from app.routers.caregiver_notifications import create_alerts
from app.services.medication_service import (
    create_medication_log,
    create_reminder,
    delete_reminder,
    list_medication_logs,
    list_reminders,
    update_reminder,
)

router = APIRouter(
    prefix="/medications",
    tags=["Medication Reminders"],
)


@router.post(
    "",
    response_model=MedicationReminderResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_medication_reminder(
    data: MedicationReminderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    return create_reminder(db, current_user.id, data)


@router.get(
    "",
    response_model=list[MedicationReminderResponse],
)
def get_medication_reminders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    return list_reminders(db, current_user.id)


@router.patch(
    "/{reminder_id}",
    response_model=MedicationReminderResponse,
)
def edit_medication_reminder(
    reminder_id: str,
    data: MedicationReminderUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    return update_reminder(
        db,
        current_user.id,
        reminder_id,
        data,
    )


@router.delete("/{reminder_id}")
def remove_medication_reminder(
    reminder_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    return delete_reminder(db, current_user.id, reminder_id)


@router.post(
    "/{reminder_id}/logs",
    response_model=MedicationLogResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_medication_log(
    reminder_id: str,
    data: MedicationLogCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    result = create_medication_log(db, current_user.id, reminder_id, data)
    if data.status == "missed":
        create_alerts(db, current_user.id, "missed_dose", "A patient you support has recorded a medication dose as missed. Please follow up with them.")
        db.commit()
    return result


@router.get(
    "/{reminder_id}/logs",
    response_model=list[MedicationLogResponse],
)
def get_medication_logs(
    reminder_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_patient),
):
    return list_medication_logs(
        db,
        current_user.id,
        reminder_id,
    )
