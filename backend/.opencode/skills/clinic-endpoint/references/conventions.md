# Clinic backend conventions

## Style

Match the surrounding code exactly:

- `router = APIRouter(prefix="/<resource>", tags=["<Resource>"])`
- `db: Session = Depends(get_db)` on every endpoint that touches the DB
- `db.query(Model).filter(...).first()` for lookups
- `HTTPException(status_code=404, detail="<Thing> not found")`
- Plain dict responses (and `format_appointment(...)` for appointments)
- Plain FastAPI function parameters for input; `app/schemas.py` is an empty placeholder
- No auth dependencies: `/auth/*` endpoints are identity lookups only (patient name+mobile, `doctor_id`, any non-empty staff name) — there are no passwords, tokens, or sessions

## Domain rules

- Sessions AM 09:00–13:00, PM 14:00–18:00; slots every 10 minutes
- New visit 20 minutes, follow-up 10 minutes (`services/booking_rules.py`)
- Only weekly-schedule rows with status `OPD` produce slots; holidays block all slots
- Follow-ups need a prior `COMPLETED` visit with the same doctor and matching speciality
- Cancellation is rejected within 2 hours of the appointment
- Statuses are stored uppercase (`BOOKED`, `COMPLETED`, `CANCELLED`) but often compared case-insensitively
- `Appointment.start_time` is a `String` `"HH:MM"`, not a Time column; convert with `time.fromisoformat` for datetime math

## Gotchas

- `app/database.py` uses `sqlite:///./data/healthcare.db`, relative to the working directory: always run from `backend/`
- Importing `app/main.py` creates tables and seeds CSV data; seeding is skipped if `doctors` is non-empty
- No migrations: `Base.metadata.create_all` only creates missing tables, so model changes need the DB recreated or migrated manually
- `booking_rules.py` contains stale helpers referencing removed fields; the live booking flow is `routers/appointments.py` + `services/availability.py`
- Doctor specialities are a semicolon-separated string in the DB, split into a list only in API responses
- CORS allows only `http://localhost:5500` and `http://127.0.0.1:5500` (static frontend in `../frontend`)
