---
description: Add a FastAPI endpoint to the clinic backend following project conventions
---

Add this endpoint to the clinic backend: $ARGUMENTS

Follow this project's conventions:

1. **Locate the code.** Read the target router in `app/routers/`, the relevant model in `app/models.py`, and `app/database.py` first. Match the existing style exactly: `APIRouter(prefix="/<resource>", tags=["<Resource>"])`, `db: Session = Depends(get_db)`, `db.query(Model)`, `HTTPException(status_code=404, detail="... not found")`, plain dict responses, and plain FastAPI function parameters (no Pydantic schemas).
2. **Place it.** If the endpoint belongs to an existing resource, add it to that router file. Otherwise create `app/routers/<resource>.py` and register it in `app/main.py` with `app.include_router(<resource>.router)` next to the existing includes.
3. **Respect the domain rules.** Sessions are AM 09:00–13:00 and PM 14:00–18:00, slots every 10 minutes, statuses are stored uppercase (`BOOKED`, `COMPLETED`, `CANCELLED`), and `Appointment.start_time` is a `"HH:MM"` string. `/auth/*` endpoints are identity lookups only (no passwords, tokens, or session dependencies) — don't assume an auth layer exists. There are no migrations: `Base.metadata.create_all` only creates missing tables, so model changes need the DB recreated or migrated manually. Check `AGENTS.md` for gotchas before touching booking logic.
4. **Verify.** Run the API from the `backend/` directory with `.venv/bin/uvicorn app.main:app --reload`, then exercise the new endpoint with curl (there is no test suite). Never delete `data/healthcare.db`.

Finish by reporting the endpoint, the files changed, and the curl command with its response.
