---
name: Clinic Endpoint
description: Add or modify a FastAPI endpoint in the clinic backend, following its router, SQLAlchemy, and verification conventions
---

## Workflow

1. Read the target router in `app/routers/`, the relevant model in `app/models.py`, and `app/database.py` before writing code.
2. Read `references/conventions.md` for the project's style rules and gotchas.
3. Implement the endpoint in the matching router, or create `app/routers/<resource>.py` and register it in `app/main.py` next to the existing `app.include_router(...)` calls.
4. Start the API from the `backend/` directory (never another directory, or a different empty DB is created):

   ```sh
   .venv/bin/uvicorn app.main:app --reload
   ```

5. Exercise the endpoint with curl against `http://127.0.0.1:8000` (there is no test suite). If you create test data, clean it up through the API.
6. Report the endpoint, the files changed, and the curl command with its response.

## Rules

- Never delete `data/healthcare.db`; it contains live data.
- Use `.venv/bin/python` and `.venv/bin/pip`; there is no `requirements.txt` or `pyproject.toml`.
- Domain rules live in `references/conventions.md`; check `AGENTS.md` too.
