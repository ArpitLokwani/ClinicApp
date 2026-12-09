
from datetime import datetime, date, time, timedelta

from sqlalchemy.orm import Session

from .. import models
from .booking_rules import get_visit_duration


# --------------------------------------------------
# CLINIC SESSION TIMINGS
# --------------------------------------------------

# These timings correspond to AM and PM in weekly_schedule.csv.
SESSION_TIMINGS = {
    "AM": ("09:00", "13:00"),
    "PM": ("14:00", "18:00"),
}

SLOT_INTERVAL = 10


# --------------------------------------------------
# HELPER: NORMALIZE DAY
# --------------------------------------------------

DAY_MAPPING = {
    "MON": "MON",
    "MONDAY": "MON",
    "TUE": "TUE",
    "TUESDAY": "TUE",
    "WED": "WED",
    "WEDNESDAY": "WED",
    "THU": "THU",
    "THURSDAY": "THU",
    "FRI": "FRI",
    "FRIDAY": "FRI",
    "SAT": "SAT",
    "SATURDAY": "SAT",
    "SUN": "SUN",
    "SUNDAY": "SUN",
}


def normalize_day(value):
    return DAY_MAPPING.get((value or "").strip().upper())


# --------------------------------------------------
# HELPER: CONVERT TIME TO DATETIME
# --------------------------------------------------

def convert_to_datetime(value):
    """
    Supports SQLAlchemy String values such as '09:00'
    and Python datetime.time values.
    """

    if isinstance(value, datetime):
        return datetime.combine(date.today(), value.time())

    if isinstance(value, time):
        return datetime.combine(date.today(), value)

    return datetime.combine(
        date.today(),
        time.fromisoformat(str(value))
    )


# --------------------------------------------------
# GET AVAILABLE SLOTS
# --------------------------------------------------

def get_available_slots(
    db: Session,
    doctor_id: str,
    appointment_date: date,
    visit_type: str,
    patient_id: str = None
):

    # 1. Get visit duration
    try:
        duration = get_visit_duration(visit_type)
    except ValueError as error:
        raise ValueError(str(error))

    # 2. Validate doctor
    doctor = db.query(models.Doctor).filter(
        models.Doctor.doctor_id == doctor_id
    ).first()

    if not doctor:
        return []

    # 3. Check holiday
    holiday = db.query(models.Holiday).filter(
        models.Holiday.holiday_date == appointment_date
    ).first()

    if holiday:
        return []

    # 4. Get weekday in abbreviated format
    weekday = appointment_date.strftime("%a").upper()

    # 5. Fetch doctor's weekly schedule
    schedules = db.query(models.WeeklySchedule).filter(
        models.WeeklySchedule.doctor_id == doctor_id
    ).all()

    # Match abbreviated/full day names and only OPD sessions
    valid_schedules = []

    for schedule in schedules:

        schedule_day = normalize_day(schedule.day_of_week)
        schedule_status = (schedule.status or "").strip().upper()

        if schedule_day != weekday:
            continue

        # Only OPD sessions are available for normal appointments.
        if schedule_status != "OPD":
            continue

        session = (schedule.session or "").strip().upper()

        if session not in SESSION_TIMINGS:
            continue

        valid_schedules.append(schedule)

    if not valid_schedules:
        return []

    # 6. Follow-up eligibility
    normalized_visit_type = (
        visit_type.strip().lower().replace("_", "-")
    )

    if normalized_visit_type in ["follow-up", "followup"]:

        if not patient_id:
            return []

        last_completed = db.query(models.Appointment).filter(
            models.Appointment.patient_id == patient_id,
            models.Appointment.status.ilike("COMPLETED")
        ).order_by(
            models.Appointment.completed_at.desc(),
            models.Appointment.appointment_date.desc(),
            models.Appointment.start_time.desc()
        ).first()

        if not last_completed:
            return []

        if last_completed.doctor_id != doctor_id:
            return []

    # 7. Get existing appointments for this doctor and date
    appointments = db.query(models.Appointment).filter(
        models.Appointment.doctor_id == doctor_id,
        models.Appointment.appointment_date == appointment_date
    ).all()

    booked_ranges = []

    for appointment in appointments:

        status = (appointment.status or "").strip().upper()

        if status not in ["BOOKED", "CONFIRMED"]:
            continue

        booked_start = convert_to_datetime(
            appointment.start_time
        )

        booked_duration = get_visit_duration(
            appointment.visit_type
        )

        booked_end = booked_start + timedelta(
            minutes=booked_duration
        )

        booked_ranges.append((booked_start, booked_end))

    # 8. Generate slots
    available_slots = []
    added_slots = set()

    now = datetime.now()

    for schedule in valid_schedules:

        session = (schedule.session or "").strip().upper()

        session_start, session_end = SESSION_TIMINGS[session]

        current = datetime.combine(
            appointment_date,
            time.fromisoformat(session_start)
        )

        end = datetime.combine(
            appointment_date,
            time.fromisoformat(session_end)
        )

        while current + timedelta(minutes=duration) <= end:

            slot_end = current + timedelta(minutes=duration)

            # Do not offer past slots
            if current <= now:
                current += timedelta(minutes=SLOT_INTERVAL)
                continue

            # Check overlap with existing bookings
            is_booked = any(
                current < booked_end and slot_end > booked_start
                for booked_start, booked_end in booked_ranges
            )

            slot_time = current.strftime("%H:%M")

            # Avoid duplicate slots
            if not is_booked and slot_time not in added_slots:

                available_slots.append({
                    "doctor_id": doctor_id,
                    "date": appointment_date.isoformat(),
                    "start_time": slot_time,
                    "end_time": slot_end.strftime("%H:%M"),
                    "visit_type": visit_type
                })

                added_slots.add(slot_time)

            current += timedelta(minutes=SLOT_INTERVAL)

    return sorted(
        available_slots,
        key=lambda slot: slot["start_time"]
    )
