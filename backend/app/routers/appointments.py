from datetime import date, time, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models
from ..services.availability import get_available_slots
from ..services.booking_rules import get_visit_duration


router = APIRouter(
    prefix="/appointments",
    tags=["Appointments"]
)


# ============================================================
# HELPER: FORMAT APPOINTMENT RESPONSE
# ============================================================

def format_appointment(appointment, db: Session):

    duration = get_visit_duration(appointment.visit_type)

    # Convert start_time safely
    if isinstance(appointment.start_time, str):
        appointment_start = time.fromisoformat(
            appointment.start_time
        )
    else:
        appointment_start = appointment.start_time

    end_datetime = datetime.combine(
        appointment.appointment_date,
        appointment_start
    ) + timedelta(minutes=duration)

    # Get patient details
    patient = db.query(models.Patient).filter(
        models.Patient.patient_id == appointment.patient_id
    ).first()

    # Get doctor details
    doctor = db.query(models.Doctor).filter(
        models.Doctor.doctor_id == appointment.doctor_id
    ).first()

    return {
        "id": appointment.id,
        "appointment_id": appointment.id,

        "patient_id": appointment.patient_id,
        "patient_name": patient.name if patient else "",
        "patient_mobile": patient.mobile if patient else "",

        "doctor_id": appointment.doctor_id,
        "doctor_name": doctor.name if doctor else "",

        "appointment_date": appointment.appointment_date,
        "date": appointment.appointment_date,

        "start_time": appointment_start.strftime("%H:%M"),
        "end_time": end_datetime.strftime("%H:%M"),

        "visit_type": appointment.visit_type,
        "status": appointment.status,

        "completed_at": appointment.completed_at
    }


# ============================================================
# HELPER: VALIDATE DOCTOR SPECIALITY
# ============================================================

def get_doctor_specialities(doctor):

    return [
        item.strip().lower()
        for item in (doctor.specialities or "").split(";")
        if item.strip()
    ]


# ============================================================
# 1. FIND AVAILABLE SLOTS
# ============================================================

@router.get("/slots")
def find_available_slots(
    doctor_id: str,
    appointment_date: date = Query(..., alias="date"),
    visit_type: str = "new",
    patient_id: str = None,
    db: Session = Depends(get_db)
):

    doctor = db.query(models.Doctor).filter(
        models.Doctor.doctor_id == doctor_id
    ).first()

    if not doctor:
        raise HTTPException(
            status_code=404,
            detail="Doctor not found"
        )

    try:

        slots = get_available_slots(
            db=db,
            doctor_id=doctor_id,
            appointment_date=appointment_date,
            visit_type=visit_type,
            patient_id=patient_id
        )

        return {
            "doctor_id": doctor_id,
            "date": appointment_date,
            "visit_type": visit_type,
            "available_slots": slots
        }

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ============================================================
# 2. BOOK APPOINTMENT
# ============================================================

@router.post("/")
def book_appointment(
    patient_id: str,
    doctor_id: str,
    speciality: str,
    appointment_date: date,
    start_time: time,
    visit_type: str = "new",
    db: Session = Depends(get_db)
):

    # --------------------------------------------------------
    # Validate patient
    # --------------------------------------------------------

    patient = db.query(models.Patient).filter(
        models.Patient.patient_id == patient_id
    ).first()

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    # --------------------------------------------------------
    # Validate doctor
    # --------------------------------------------------------

    doctor = db.query(models.Doctor).filter(
        models.Doctor.doctor_id == doctor_id
    ).first()

    if not doctor:

        raise HTTPException(
            status_code=404,
            detail="Doctor not found"
        )

    # --------------------------------------------------------
    # Validate speciality
    # --------------------------------------------------------

    specialities = get_doctor_specialities(doctor)

    if speciality.strip().lower() not in specialities:

        raise HTTPException(
            status_code=400,
            detail="Selected speciality is not available with this doctor."
        )

    # --------------------------------------------------------
    # Validate visit type
    # --------------------------------------------------------

    try:

        duration = get_visit_duration(visit_type)

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    # --------------------------------------------------------
    # Prevent past appointments
    # --------------------------------------------------------

    appointment_datetime = datetime.combine(
        appointment_date,
        start_time
    )

    if appointment_datetime <= datetime.now():

        raise HTTPException(
            status_code=400,
            detail="Cannot book an appointment in the past."
        )

    # --------------------------------------------------------
    # FOLLOW-UP VALIDATION
    # --------------------------------------------------------

    normalized_visit_type = (
        visit_type.strip()
        .lower()
        .replace("_", "-")
    )

    if normalized_visit_type in ["follow-up", "followup"]:

        latest_completed = db.query(
            models.Appointment
        ).filter(
            models.Appointment.patient_id == patient_id,
            models.Appointment.status.ilike("completed")
        ).order_by(
            models.Appointment.completed_at.desc(),
            models.Appointment.appointment_date.desc(),
            models.Appointment.start_time.desc()
        ).first()

        if not latest_completed:

            raise HTTPException(
                status_code=400,
                detail="Follow-up is allowed only after a completed visit."
            )

        if latest_completed.doctor_id != doctor_id:

            raise HTTPException(
                status_code=400,
                detail="Follow-up must be booked with the doctor who completed your previous visit."
            )

        previous_doctor = db.query(
            models.Doctor
        ).filter(
            models.Doctor.doctor_id == latest_completed.doctor_id
        ).first()

        if (
            not previous_doctor
            or speciality.strip().lower()
            not in get_doctor_specialities(previous_doctor)
        ):

            raise HTTPException(
                status_code=400,
                detail="Follow-up must be for the same speciality as your previous visit."
            )

    # --------------------------------------------------------
    # CHECK AVAILABLE SLOTS
    # --------------------------------------------------------

    try:

        slots = get_available_slots(
            db=db,
            doctor_id=doctor_id,
            appointment_date=appointment_date,
            visit_type=visit_type,
            patient_id=patient_id
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    requested_start = start_time.strftime("%H:%M")

    slot_exists = any(
        slot.get("start_time") == requested_start
        for slot in slots
    )

    if not slot_exists:

        raise HTTPException(
            status_code=400,
            detail="This appointment slot is no longer available."
        )

    # --------------------------------------------------------
    # CREATE APPOINTMENT
    # --------------------------------------------------------

    appointment = models.Appointment(
        patient_id=patient_id,
        doctor_id=doctor_id,
        appointment_date=appointment_date,
        start_time=start_time.strftime("%H:%M"),
        visit_type=visit_type,
        status="BOOKED"
    )

    try:

        db.add(appointment)

        db.commit()

        db.refresh(appointment)

    except Exception as error:

        db.rollback()

        print("BOOKING ERROR:", error)

        raise HTTPException(
            status_code=500,
            detail="Unable to book appointment. Please try again."
        )

    # --------------------------------------------------------
    # RETURN COMPLETE APPOINTMENT
    # --------------------------------------------------------

    return {
        "message": "Appointment booked successfully",
        **format_appointment(appointment, db)
    }


# ============================================================
# 3. GET ALL APPOINTMENTS
# ============================================================

@router.get("/")
def get_all_appointments(
    db: Session = Depends(get_db)
):

    appointments = db.query(
        models.Appointment
    ).order_by(
        models.Appointment.appointment_date,
        models.Appointment.start_time
    ).all()

    return [
        format_appointment(appointment, db)
        for appointment in appointments
    ]


# ============================================================
# 4. GET PATIENT APPOINTMENTS
# ============================================================

@router.get("/my")
def get_patient_appointments(
    patient_id: str,
    db: Session = Depends(get_db)
):

    patient = db.query(models.Patient).filter(
        models.Patient.patient_id == patient_id
    ).first()

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    appointments = db.query(
        models.Appointment
    ).filter(
        models.Appointment.patient_id == patient_id
    ).order_by(
        models.Appointment.appointment_date.desc(),
        models.Appointment.start_time.desc()
    ).all()

    return [
        format_appointment(appointment, db)
        for appointment in appointments
    ]


# ============================================================
# 5. GET DOCTOR APPOINTMENTS
# ============================================================

@router.get("/doctor")
def get_doctor_appointments(
    doctor_id: str,
    db: Session = Depends(get_db)
):

    # Validate doctor
    doctor = db.query(models.Doctor).filter(
        models.Doctor.doctor_id == doctor_id
    ).first()

    if not doctor:

        raise HTTPException(
            status_code=404,
            detail="Doctor not found"
        )

    # Get appointments
    appointments = db.query(
        models.Appointment
    ).filter(
        models.Appointment.doctor_id == doctor_id
    ).order_by(
        models.Appointment.appointment_date,
        models.Appointment.start_time
    ).all()

    print(
        f"DOCTOR {doctor_id}: "
        f"FOUND {len(appointments)} APPOINTMENTS"
    )

    return [
        format_appointment(appointment, db)
        for appointment in appointments
    ]


# ============================================================
# 6. GET APPOINTMENT DETAILS
# ============================================================

@router.get("/{appointment_id}")
def get_appointment(
    appointment_id: int,
    db: Session = Depends(get_db)
):

    appointment = db.query(
        models.Appointment
    ).filter(
        models.Appointment.id == appointment_id
    ).first()

    if not appointment:

        raise HTTPException(
            status_code=404,
            detail="Appointment not found"
        )

    return format_appointment(appointment, db)


# ============================================================
# 7. CANCEL APPOINTMENT
# ============================================================

@router.patch("/{appointment_id}/cancel")
def cancel_appointment(
    appointment_id: int,
    db: Session = Depends(get_db)
):

    appointment = db.query(
        models.Appointment
    ).filter(
        models.Appointment.id == appointment_id
    ).first()

    if not appointment:

        raise HTTPException(
            status_code=404,
            detail="Appointment not found"
        )

    if appointment.status.lower() == "cancelled":

        raise HTTPException(
            status_code=400,
            detail="Appointment is already cancelled."
        )

    if appointment.status.lower() == "completed":

        raise HTTPException(
            status_code=400,
            detail="Completed appointments cannot be cancelled."
        )

    # Convert start time safely
    if isinstance(appointment.start_time, str):

        appointment_start = time.fromisoformat(
            appointment.start_time
        )

    else:

        appointment_start = appointment.start_time

    appointment_datetime = datetime.combine(
        appointment.appointment_date,
        appointment_start
    )

    cancellation_deadline = (
        appointment_datetime - timedelta(hours=2)
    )

    if datetime.now() >= cancellation_deadline:

        raise HTTPException(
            status_code=400,
            detail="Please contact Staff to cancel this appointment."
        )

    appointment.status = "CANCELLED"

    db.commit()

    db.refresh(appointment)

    return {
        "message": "Appointment cancelled successfully",
        "appointment_id": appointment.id,
        "status": appointment.status
    }


# ============================================================
# 8. MARK APPOINTMENT COMPLETED
# ============================================================

@router.patch("/{appointment_id}/complete")
def complete_appointment(
    appointment_id: int,
    db: Session = Depends(get_db)
):

    appointment = db.query(
        models.Appointment
    ).filter(
        models.Appointment.id == appointment_id
    ).first()

    if not appointment:

        raise HTTPException(
            status_code=404,
            detail="Appointment not found"
        )

    if appointment.status.lower() == "cancelled":

        raise HTTPException(
            status_code=400,
            detail="Cancelled appointments cannot be completed."
        )

    if appointment.status.lower() == "completed":

        raise HTTPException(
            status_code=400,
            detail="Appointment is already completed."
        )

    appointment.status = "COMPLETED"
    appointment.completed_at = datetime.utcnow()

    db.commit()

    db.refresh(appointment)

    return {
        "message": "Visit marked as completed",
        "appointment_id": appointment.id,
        "status": appointment.status,
        "completed_at": appointment.completed_at
    }


# ============================================================
# 9. DELETE APPOINTMENT
# ============================================================

@router.delete("/{appointment_id}")
def delete_appointment(
    appointment_id: int,
    db: Session = Depends(get_db)
):

    appointment = db.query(
        models.Appointment
    ).filter(
        models.Appointment.id == appointment_id
    ).first()

    if not appointment:

        raise HTTPException(
            status_code=404,
            detail="Appointment not found"
        )

    deleted_id = appointment.id

    db.delete(appointment)

    db.commit()

    return {
        "message": "Appointment deleted successfully",
        "appointment_id": deleted_id
    }