
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Patient

router = APIRouter(
    prefix="/patients",
    tags=["Patients"]
)


@router.get("/")
def get_patients(db: Session = Depends(get_db)):

    patients = db.query(Patient).all()

    return [
        {
            "patient_id": patient.patient_id,
            "name": patient.name,
            "mobile": patient.mobile
        }
        for patient in patients
    ]


@router.get("/{patient_id}")
def get_patient(
    patient_id: str,
    db: Session = Depends(get_db)
):

    patient = (
        db.query(Patient)
        .filter(Patient.patient_id == patient_id)
        .first()
    )

    if not patient:
        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    return {
        "patient_id": patient.patient_id,
        "name": patient.name,
        "mobile": patient.mobile
    }
