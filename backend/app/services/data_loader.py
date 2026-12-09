import csv
import os
from datetime import datetime

from sqlalchemy.orm import Session

from ..models import (
    Doctor,
    Patient,
    Holiday,
    WeeklySchedule,
)


DATA_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "data"
)


def load_doctors(db: Session):
    file_path = os.path.join(DATA_DIR, "doctors.csv")

    with open(file_path, newline="", encoding="utf-8") as file:
        reader = csv.DictReader(file)

        for row in reader:
            doctor = Doctor(
                doctor_id=row["doctor_id"],
                name=row["name"],
                specialities=row["specialities"],
            )

            db.add(doctor)


def load_patients(db: Session):
    file_path = os.path.join(DATA_DIR, "patients.csv")

    with open(file_path, newline="", encoding="utf-8") as file:
        reader = csv.DictReader(file)

        for row in reader:
            patient = Patient(
                patient_id=row["patient_id"],
                name=row["name"],
                mobile=row["mobile"],
                year_of_birth=int(row["year_of_birth"]),
            )

            db.add(patient)


def load_holidays(db: Session):
    file_path = os.path.join(DATA_DIR, "holidays.csv")

    with open(file_path, newline="", encoding="utf-8") as file:
        reader = csv.DictReader(file)

        for row in reader:
            holiday = Holiday(
                holiday_date=datetime.strptime(
                    row["date"],
                    "%Y-%m-%d"
                ).date(),
                name=row["name"],
            )

            db.add(holiday)


def load_weekly_schedule(db: Session):
    file_path = os.path.join(
        DATA_DIR,
        "weekly_schedule.csv"
    )

    with open(file_path, newline="", encoding="utf-8") as file:
        reader = csv.DictReader(file)

        for row in reader:
            schedule = WeeklySchedule(
                doctor_id=row["doctor_id"],
                day_of_week=row["day"],
                session=row["session"],
                status=row["status"],
            )

            db.add(schedule)


def load_all_data(db: Session):
    """
    Load the initial clinic data pack.

    Appointments are intentionally NOT loaded.
    """

    # Prevent duplicate loading
    if db.query(Doctor).count() > 0:
        return False

    load_doctors(db)
    load_patients(db)
    load_holidays(db)
    load_weekly_schedule(db)

    db.commit()

    return True