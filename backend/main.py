from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.config import FRONTEND_URL
from backend.routers import menu, rooms, auth, users, classes, fees, results, students, tutors, subjects, attendance, events, tutor_leaves, invoices, assessments, centre

app = FastAPI(title="Tuition Portal API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(students.router)
app.include_router(tutors.router)
app.include_router(classes.router)
app.include_router(subjects.router)
app.include_router(fees.router)
app.include_router(results.router)
app.include_router(rooms.router)
app.include_router(menu.router)
app.include_router(attendance.router)   # ← new
app.include_router(events.router)       # ← new
app.include_router(tutor_leaves.router) # ← new
app.include_router(invoices.router)
app.include_router(assessments.router)
app.include_router(centre.router)


# A write that would mix two centres' data is refused (see backend/tenancy.py)
from fastapi import Request
from fastapi.responses import JSONResponse
from backend.tenancy import CrossCentreError


@app.exception_handler(CrossCentreError)
async def _cross_centre(request: Request, exc: CrossCentreError):
    return JSONResponse(status_code=403, content={"detail": "That record belongs to another centre"})
