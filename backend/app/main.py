import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, engine, SessionLocal
from . import models

from .routers import (
    auth,
    patients,
    doctors,
    staff,
    appointments
)

from .services.data_loader import load_all_data


# =========================================================
# Create database tables
# =========================================================

Base.metadata.create_all(bind=engine)


# =========================================================
# Load initial CSV data
# =========================================================

db = SessionLocal()

try:
    loaded = load_all_data(db)

    if loaded:
        print("Clinic data loaded successfully.")
    else:
        print("Clinic data already exists.")

finally:
    db.close()


# =========================================================
# FastAPI Application
# =========================================================

app = FastAPI(
    title="Clinic Appointment Management System",
    description="Patient, Doctor and Staff Appointment Management",
    version="1.0.0"
)


# =========================================================
# CORS
# Allows HTML/CSS/JS frontend to communicate with FastAPI
# =========================================================

_cors_origins = [
    origin.strip()
    for origin in os.environ.get(
        "CORS_ALLOW_ORIGINS",
        "http://localhost:5500,http://127.0.0.1:5500",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================================
# Routers
# =========================================================

app.include_router(auth.router)
app.include_router(patients.router)
app.include_router(doctors.router)
app.include_router(staff.router)
app.include_router(appointments.router)


# =========================================================
# Root Endpoint
# =========================================================

@app.get("/")
def root():
    return {
        "message": "Clinic Appointment Management System",
        "status": "running"
    }


# =========================================================
# Health Check
# =========================================================

@app.get("/health")
def health():
    return {
        "status": "healthy"
    }