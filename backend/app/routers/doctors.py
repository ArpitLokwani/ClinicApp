
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Doctor

router = APIRouter(
    prefix="/doctors",
    tags=["Doctors"]
)


@router.get("/")
def get_doctors(db: Session = Depends(get_db)):

    doctors = db.query(Doctor).all()

    return [
        {
            "doctor_id": doctor.doctor_id,
            "name": doctor.name,
            "specialities": [
                item.strip()
                for item in (doctor.specialities or "").split(";")
                if item.strip()
            ]
        }
        for doctor in doctors
    ]


@router.get("/{doctor_id}")
def get_doctor(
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
            detail="Doctor not found"
        )

    return {
        "doctor_id": doctor.doctor_id,
        "name": doctor.name,
        "specialities": [
            item.strip()
            for item in (doctor.specialities or "").split(";")
            if item.strip()
        ]
    }
