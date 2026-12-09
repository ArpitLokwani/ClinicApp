
from datetime import datetime, date, time, timedelta


# Appointment durations
NEW_VISIT_DURATION = 20
FOLLOW_UP_DURATION = 10
SLOT_INTERVAL = 10

# Patient cancellation deadline
CANCELLATION_CUTOFF_HOURS = 2


def get_visit_duration(visit_type: str) -> int:
    """Return appointment duration in minutes."""

    visit_type = visit_type.lower().strip()

    if visit_type in ["new", "consultation", "new_consultation"]:
        return NEW_VISIT_DURATION

    if visit_type in ["follow-up", "follow_up", "followup"]:
        return FOLLOW_UP_DURATION

    raise ValueError("Invalid visit type")


def is_valid_visit_type(visit_type: str) -> bool:
    return visit_type.lower().strip() in [
        "new",
        "consultation",
        "new_consultation",
        "follow-up",
        "follow_up",
        "followup"
    ]


def has_time_overlap(
    start1: time,
    end1: time,
    start2: time,
    end2: time
) -> bool:
    """Check whether two appointment time ranges overlap."""

    return start1 < end2 and end1 > start2


def is_patient_cancellation_allowed(
    appointment_date: date,
    appointment_start_time: time
) -> bool:
    """
    Patients can cancel until 2 hours before the appointment.
    """

    appointment_datetime = datetime.combine(
        appointment_date,
        appointment_start_time
    )

    cancellation_deadline = (
        appointment_datetime
        - timedelta(hours=CANCELLATION_CUTOFF_HOURS)
    )

    return datetime.now() < cancellation_deadline


def validate_follow_up_doctor(
    db,
    patient_id: str,
    doctor_id: str,
    speciality: str
):
    """
    A patient can book a follow-up only with the doctor
    who completed their most recent visit in the same speciality.
    """

    from .. import models

    last_completed = (
        db.query(models.Appointment)
        .filter(
            models.Appointment.patient_id == patient_id,
            models.Appointment.speciality == speciality,
            models.Appointment.status == "completed"
        )
        .order_by(
            models.Appointment.date.desc(),
            models.Appointment.start_time.desc()
        )
        .first()
    )

    if not last_completed:
        return False, (
            "A follow-up appointment is not available because "
            "you do not have a completed visit in this speciality."
        )

    if last_completed.doctor_id != doctor_id:
        return False, (
            "Follow-up appointments must be booked with "
            "the doctor who completed your last visit "
            "in this speciality."
        )

    return True, "Follow-up booking is allowed."


def validate_patient_cancellation(
    appointment,
    current_time=None
):
    """
    Validate patient cancellation permission.
    Staff cancellation is handled separately in the API.
    """

    if appointment.status == "cancelled":
        return False, "This appointment is already cancelled."

    if appointment.status == "completed":
        return False, "Completed appointments cannot be cancelled."

    appointment_datetime = datetime.combine(
        appointment.date,
        appointment.start_time
    )

    now = current_time or datetime.now()

    deadline = appointment_datetime - timedelta(
        hours=CANCELLATION_CUTOFF_HOURS
    )

    if now >= deadline:
        return False, "Please contact Staff to cancel this appointment."

    return True, "Cancellation is allowed."


def validate_booking_time(
    appointment_date: date,
    start_time: time,
    end_time: time
):
    """Validate appointment date and time."""

    if appointment_date < date.today():
        return False, "You cannot book an appointment in the past."

    if start_time >= end_time:
        return False, "Appointment end time must be after start time."

    if start_time.minute % SLOT_INTERVAL != 0:
        return False, "Appointments must start in 10-minute increments."

    return True, "Booking time is valid."
