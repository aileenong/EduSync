# Tuition Portal

A web app for tuition centres: classes, tutors, students, parents, timetables,
fees/invoices and assessments. One installation can host several centres; each
centre only ever sees its own data.

- **backend/** — Python (FastAPI) API on http://127.0.0.1:8000 (`/docs` lists every endpoint)
- **frontend/** — React app on http://localhost:5173
- **Database** — PostgreSQL; connection settings live in `backend/.env` (never commit or share it)

## Running it (two terminals)

```
# Terminal 1 — backend (from the tuition_portal folder)
cd C:\Users\heart\Apps\tuition_portal
uvicorn backend.main:app --reload

# Terminal 2 — frontend
cd C:\Users\heart\Apps\tuition_portal\frontend
npm.cmd run dev
```

Open **http://localhost:5173** (use `localhost`, not `127.0.0.1`).

## Updating the database after a code change

Always back up first, then apply the migrations:

```
cd C:\Users\heart\Apps\tuition_portal
pip install -r backend\requirements.txt
python -m backend.backup
alembic upgrade head
```

`alembic current` shows which version the database is at. Migrations live in
`backend/migrations/versions/`. A failed upgrade is rolled back automatically
(PostgreSQL), so the database is left as it was.

## Backups

```
python -m backend.backup            # saves backups\<db>_<date>.dump, keeps the newest 14
python -m backend.backup --keep 30
```

Restore (replaces the current data — stop the backend first):

```
pg_restore --clean --if-exists -d tuition_db backups\<file>.dump
```

### Daily backup (Windows Task Scheduler)

1. Open **Task Scheduler** → **Create Basic Task** → name it "Tuition Portal backup" → **Daily**, pick a time.
2. Action: **Start a program**
   - Program: `python`
   - Arguments: `-m backend.backup`
   - Start in: `C:\Users\heart\Apps\tuition_portal`
3. Copy the `backups` folder somewhere off this PC (e.g. OneDrive) now and then.

## Handy scripts

| Command | What it does |
| --- | --- |
| `python -m backend.reset_password` | Set a new password for any account (lists accounts and their centres) |
| `python -m backend.create_superadmin` | Create the first super-admin on a brand-new database |
| `python -m backend.backup` | Back up the database |

## Centres, branches and roles

- A **centre** is a tuition company; a **branch** is one of its locations. Rooms and
  classes belong to a branch. Admins manage both in **Admin → Settings**.
- One login can belong to several centres with a different role at each
  (e.g. tutor at one, parent at another). The centre switcher is in the top bar.
- **Super-admins** can enter every centre, create centres (Admin → Settings) and edit the menu.
- Centre separation is enforced in one place, `backend/tenancy.py`: every query is
  limited to the active centre and a record can't point at another centre's record.
  New centre-owned tables must inherit `CentreScoped`.
- Page visibility per role is set in `frontend/src/access.js`; the server checks every
  request regardless.

## Personal data

NRIC numbers are not collected (PDPA NRIC guidelines). Students are identified by
their admission number.
