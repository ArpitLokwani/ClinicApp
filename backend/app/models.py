from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    Date,
    DateTime,
    ForeignKey,
)

from .database import Base


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(String, unique=True, nullable=False, index=True)
    name = Column(String, nullable=False)
    specialities = Column(String, nullable=False)


class WeeklySchedule(Base):
    __tablename__ = "weekly_schedule"

    id = Column(Integer, primary_key=True, index=True)

    doctor_id = Column(
        String,
        ForeignKey("doctors.doctor_id"),
        nullable=False
    )

    day_of_week = Column(String, nullable=False)
    session = Column(String, nullable=False)
    status = Column(String, nullable=False)


class Holiday(Base):
    __tablename__ = "holidays"

    id = Column(Integer, primary_key=True, index=True)

    holiday_date = Column(Date, nullable=False, unique=True)
    name = Column(String, nullable=False)


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)

    patient_id = Column(String, unique=True, nullable=False, index=True)

    name = Column(String, nullable=False)

    mobile = Column(
        String,
        unique=True,
        nullable=False,
        index=True
    )

    year_of_birth = Column(Integer, nullable=False)

    created_at = Column(
        DateTime,
        default=datetime.utcnow
    )


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)

    patient_id = Column(
        String,
        ForeignKey("patients.patient_id"),
        nullable=False
    )

    doctor_id = Column(
        String,
        ForeignKey("doctors.doctor_id"),
        nullable=False
    )

    appointment_date = Column(Date, nullable=False)

    start_time = Column(String, nullable=False)

    visit_type = Column(String, nullable=False)

    status = Column(
        String,
        nullable=False,
        default="BOOKED"
    )

    completed_at = Column(
        DateTime,
        nullable=True
    )