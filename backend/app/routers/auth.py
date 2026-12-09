from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Patient, Doctor


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.post("/patient/login")
def patient_login(
    name: str,
    mobile: str,
    db: Session = Depends(get_db)
):
    patient = (
        db.query(Patient)
        .filter(Patient.mobile == mobile)
        .first()
    )

    # Existing patient
    if patient:

        if patient.name.lower() != name.lower():
            raise HTTPException(
                status_code=401,
                detail="Name does not match this mobile number."
            )

        return {
            "success": True,
            "role": "patient",
            "patient_id": patient.patient_id,
            "name": patient.name,
            "mobile": patient.mobile
        }

    # New patient
    patient_count = db.query(Patient).count()

    new_patient = Patient(
        patient_id=f"P{patient_count + 1:03d}",
        name=name,
        mobile=mobile,
        year_of_birth=2000
    )

    db.add(new_patient)
    db.commit()
    db.refresh(new_patient)

    return {
        "success": True,
        "role": "patient",
        "patient_id": new_patient.patient_id,
        "name": new_patient.name,
        "mobile": new_patient.mobile,
        "new_patient": True
    }


@router.post("/doctor/login")
def doctor_login(
    doctor_id: str,
    db: Session = Depends(get_db)
):
    doctor = (
        db.query(Doctor)
        .filter(Doctor.doctor_id == doctor_id)
        .first()
    )

    if not doctor:
        raise HTTPException(
            status_code=404,
            detail="Doctor not found."
        )

    return {
        "success": True,
        "role": "doctor",
        "doctor_id": doctor.doctor_id,
        "name": doctor.name,
        "specialities": doctor.specialities.split(";")
    }


@router.post("/staff/login")
def staff_login(name: str):
    if not name.strip():
        raise HTTPException(
            status_code=400,
            detail="Staff name is required."
        )

    return {
        "success": True,
        "role": "staff",
        "name": name.strip()
    }