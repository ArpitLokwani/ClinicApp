# AGENTS.md

FastAPI + SQLAlchemy clinic appointment backend. Python venv in `.venv` (3.15).

## Run

- There is no `requirements.txt`, `pyproject.toml`, or README. Installed packages in `.venv` are the source of truth (fastapi, uvicorn, sqlalchemy, pydantic, python-dotenv, python-multipart). Use `.venv/bin/python` and `.venv/bin/pip`.
- Start the API **from this `backend/` directory**: `.venv/bin/uvicorn app.main:app --reload`
- No test suite or test framework is installed. Verify by running the server and exercising endpoints via `/docs` or curl. If you add tests, install pytest into `.venv` first.

## Critical: run from `backend/`

`app/database.py` uses `sqlite:///./data/healthcare.db` — relative to the current working directory. Running from anywhere else silently creates/uses a different empty DB.

## Database and seed data

- Importing `app/main.py` creates tables and seeds from `data/*.csv` (`app/services/data_loader.py`).
- Seeding is skipped if the `doctors` table is non-empty. To re-seed, delete `data/healthcare.db` and restart.
- `data/healthcare.db` contains live data; don't delete it casually.
- `data/appointments_seed.csv` is intentionally never loaded (and its columns don't match the current `Appointment` model).
- No migrations: `Base.metadata.create_all` only creates missing tables. Model changes do not alter an existing `data/healthcare.db`; delete/recreate it or migrate manually.

## Architecture

- `app/main.py` wires routers and startup seeding; `app/database.py` engine/session; `app/models.py` SQLAlchemy models.
- `app/routers/` HTTP endpoints; `app/services/availability.py` slot generation; `app/services/booking_rules.py` durations/cancellation rules; `app/services/data_loader.py` CSV seeding.
- `app/schemas.py` and `app/dependencies.py` are empty placeholders. Request validation uses plain FastAPI function parameters, not Pydantic schemas.
- `app/routers/staff.py` only declares a router prefix; staff login lives in `app/routers/auth.py`.
- `/auth/*` login endpoints are identity lookups only (patient name+mobile, `doctor_id`, any non-empty staff name) — no passwords, tokens, or session dependencies. Don't assume an auth layer exists.

## Gotchas

- `Appointment.start_time` is a `String` (`"HH:MM"`), not a Time column. Convert with `time.fromisoformat` when doing datetime math.
- Statuses are stored uppercase (`BOOKED`, `COMPLETED`, `CANCELLED`) but compared case-insensitively in most code.
- `booking_rules.py` contains stale helpers referencing fields that no longer exist (`Appointment.speciality`, `Appointment.date`, lowercase `"completed"`). The live booking flow is `routers/appointments.py` + `services/availability.py`; don't trust those helpers without checking.
- Doctor `specialities` is a semicolon-separated string in the DB/CSV, split into a list only in API responses.

## Domain rules

- Sessions: AM 09:00–13:00, PM 14:00–18:00; slots every 10 min; new visit 20 min, follow-up 10 min (`services/availability.py`, `services/booking_rules.py`).
- Only weekly-schedule rows with status `OPD` produce slots; holidays block all slots.
- Follow-ups require a prior `COMPLETED` visit with the same doctor (and matching speciality).
- Cancellation endpoint rejects cancellations within 2 hours of the appointment.

## CORS

Allowed origins are only `http://localhost:5500` and `http://127.0.0.1:5500`, matching the static frontend in `../frontend` (plain HTML/CSS/JS). Serve the frontend on port 5500 (e.g. Live Server) and the API on 8000 (`frontend/app.js` hardcodes `API_BASE = "http://127.0.0.1:8000"`). Add an origin in `app/main.py` if you serve the frontend on another port.
