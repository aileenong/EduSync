"""
backend/routers/attendance.py

Endpoints:
  POST   /attendance/sessions                    – create a session for a class date
  GET    /attendance/sessions/today              – all sessions for today
  GET    /attendance/sessions/{session_id}       – session detail + enrolled students
  POST   /attendance/sessions/{session_id}/submit – bulk-submit attendance
  GET    /attendance/sessions/{session_id}/records – all attendance records for session
  GET    /attendance/report/class/{class_id}     – summary report per class
  GET    /attendance/report/student/{student_id} – all attendance for one student
  PATCH  /attendance/sessions/{session_id}/status – mark session completed/cancelled
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import date, datetime

from ..database import get_db
from .. import models, schemas
from .auth import get_current_user
from ..permissions import (
    ensure_can_manage_class, ensure_can_view_student,
)

router = APIRouter(prefix="/attendance", tags=["attendance"])


# ── helpers ───────────────────────────────────────────────────────────────────

def _require_admin_or_tutor(current_user: models.User):
    if current_user.role not in ("admin", "tutor"):
        raise HTTPException(status_code=403, detail="Insufficient permissions")


def _get_session_or_404(session_id: int, db: Session) -> models.ClassSession:
    s = db.query(models.ClassSession).filter(models.ClassSession.id == session_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Session not found")
    return s


# ── Session management ────────────────────────────────────────────────────────

@router.post("/sessions", response_model=schemas.ClassSessionOut, status_code=201)
def create_session(
    payload: schemas.ClassSessionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Create a class session for a specific date. Usually called when admin/tutor
    wants to take attendance for a class that ran on a given day."""
    _require_admin_or_tutor(current_user)

    cls = db.query(models.Class).filter(models.Class.id == payload.class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    ensure_can_manage_class(current_user, cls)

    # Prevent duplicate session for same class + date
    existing = (
        db.query(models.ClassSession)
        .filter(
            models.ClassSession.class_id == payload.class_id,
            models.ClassSession.session_date == payload.session_date,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Session already exists for this class on {payload.session_date}",
        )

    session = models.ClassSession(
        class_id=payload.class_id,
        session_date=payload.session_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        notes=payload.notes,
        status="pending",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("/sessions/today", response_model=List[schemas.ClassSessionWithClass])
def get_today_sessions(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Today's sessions: all for admin, own classes for a tutor."""
    _require_admin_or_tutor(current_user)
    today = date.today()
    q = db.query(models.ClassSession).filter(models.ClassSession.session_date == today)
    if current_user.role == "tutor":
        tutor = current_user.tutor_profile
        if not tutor:
            return []
        q = q.join(models.Class, models.Class.id == models.ClassSession.class_id) \
             .filter(models.Class.tutor_id == tutor.id)
    return q.order_by(models.ClassSession.start_time).all()


@router.get("/sessions/{session_id}", response_model=schemas.ClassSessionOut)
def get_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    _require_admin_or_tutor(current_user)
    session = _get_session_or_404(session_id, db)
    ensure_can_manage_class(current_user, session.class_)
    return session


@router.patch("/sessions/{session_id}/status")
def update_session_status(
    session_id: int,
    status: str,                        # completed | cancelled | pending
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    _require_admin_or_tutor(current_user)
    session = _get_session_or_404(session_id, db)
    ensure_can_manage_class(current_user, session.class_)
    if status not in ("pending", "completed", "cancelled"):
        raise HTTPException(status_code=400, detail="Invalid status value")
    session.status = status
    db.commit()
    return {"ok": True, "status": status}


# ── Attendance submission ─────────────────────────────────────────────────────

@router.post("/sessions/{session_id}/submit", response_model=List[schemas.AttendanceOut])
def submit_attendance(
    session_id: int,
    payload: schemas.AttendanceSubmit,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """
    Bulk-upsert attendance for a session.
    - Creates or updates one Attendance row per student record.
    - Also upserts a tutor-level record (student_id=None, tutor_id=class tutor).
    - Marks the session as 'completed'.
    """
    _require_admin_or_tutor(current_user)
    session = _get_session_or_404(session_id, db)

    cls = db.query(models.Class).filter(models.Class.id == session.class_id).first()
    ensure_can_manage_class(current_user, cls)
    results = []

    # Upsert tutor attendance row (student_id=None identifies it as tutor row)
    tutor_row = (
        db.query(models.Attendance)
        .filter(
            models.Attendance.session_id == session_id,
            models.Attendance.student_id == None,
            models.Attendance.tutor_id == cls.tutor_id,
        )
        .first()
    )
    if tutor_row:
        tutor_row.tutor_status = payload.tutor_status
        tutor_row.marked_by = current_user.id
        tutor_row.updated_at = datetime.utcnow()
    else:
        tutor_row = models.Attendance(
            session_id=session_id,
            student_id=None,
            tutor_id=cls.tutor_id,
            tutor_status=payload.tutor_status,
            marked_by=current_user.id,
        )
        db.add(tutor_row)
    db.flush()
    results.append(tutor_row)

    # Upsert per-student rows
    for rec in payload.records:
        existing = (
            db.query(models.Attendance)
            .filter(
                models.Attendance.session_id == session_id,
                models.Attendance.student_id == rec.student_id,
            )
            .first()
        )
        if existing:
            existing.student_status = rec.student_status
            existing.check_in_time = rec.check_in_time
            existing.notes = rec.notes
            existing.marked_by = current_user.id
            existing.updated_at = datetime.utcnow()
            results.append(existing)
        else:
            att = models.Attendance(
                session_id=session_id,
                student_id=rec.student_id,
                tutor_id=cls.tutor_id,
                student_status=rec.student_status,
                check_in_time=rec.check_in_time,
                notes=rec.notes,
                marked_by=current_user.id,
            )
            db.add(att)
            db.flush()
            results.append(att)

    # Mark session completed
    session.status = "completed"
    db.commit()
    for r in results:
        db.refresh(r)
    return results


@router.get("/sessions/{session_id}/records", response_model=List[schemas.AttendanceWithStudent])
def get_session_records(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Return all attendance records for a session (student rows only)."""
    _require_admin_or_tutor(current_user)
    session = _get_session_or_404(session_id, db)
    ensure_can_manage_class(current_user, session.class_)
    records = (
        db.query(models.Attendance)
        .filter(
            models.Attendance.session_id == session_id,
            models.Attendance.student_id != None,
        )
        .all()
    )
    return records


# ── Reports ───────────────────────────────────────────────────────────────────

@router.get("/report/class/{class_id}", response_model=schemas.ClassAttendanceSummary)
def class_attendance_report(
    class_id: int,
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Attendance summary for a class, optionally filtered by date range."""
    _require_admin_or_tutor(current_user)
    cls = db.query(models.Class).filter(models.Class.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    ensure_can_manage_class(current_user, cls)

    session_q = db.query(models.ClassSession).filter(
        models.ClassSession.class_id == class_id,
        models.ClassSession.status == "completed",
    )
    if from_date:
        session_q = session_q.filter(models.ClassSession.session_date >= from_date)
    if to_date:
        session_q = session_q.filter(models.ClassSession.session_date <= to_date)

    completed_sessions = session_q.all()
    total_sessions = len(completed_sessions)
    session_ids = [s.id for s in completed_sessions]

    # Get enrolled students
    enrollments = (
        db.query(models.Enrollment)
        .filter(
            models.Enrollment.class_id == class_id,
            models.Enrollment.is_active == True,
        )
        .all()
    )

    student_summaries = []
    total_rates = []

    for enr in enrollments:
        student = enr.student
        if not student:
            continue

        if session_ids:
            records = (
                db.query(models.Attendance)
                .filter(
                    models.Attendance.session_id.in_(session_ids),
                    models.Attendance.student_id == student.id,
                )
                .all()
            )
        else:
            records = []

        counts = {"present": 0, "absent": 0, "late": 0, "medical": 0}
        for r in records:
            if r.student_status in counts:
                counts[r.student_status] += 1

        attended = counts["present"] + counts["late"]
        rate = round((attended / total_sessions * 100), 1) if total_sessions > 0 else 0.0
        total_rates.append(rate)

        student_summaries.append(
            schemas.StudentAttendanceSummary(
                student_id=student.id,
                student_name=student.user.full_name if student.user else "Unknown",
                admission_no=student.admission_no,
                total_sessions=total_sessions,
                present=counts["present"],
                absent=counts["absent"],
                late=counts["late"],
                medical=counts["medical"],
                attendance_rate=rate,
            )
        )

    avg_rate = round(sum(total_rates) / len(total_rates), 1) if total_rates else 0.0

    return schemas.ClassAttendanceSummary(
        class_id=class_id,
        subject=cls.subject,
        level=cls.level,
        total_sessions=total_sessions,
        avg_attendance_rate=avg_rate,
        students=student_summaries,
    )


@router.get("/report/student/{student_id}")
def student_attendance_report(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """All attendance records across all classes for one student."""
    student = db.query(models.Student).filter(models.Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    ensure_can_view_student(db, current_user, student_id)

    records = (
        db.query(models.Attendance)
        .filter(models.Attendance.student_id == student_id)
        .order_by(models.Attendance.session_id.desc())
        .all()
    )

    result = []
    for r in records:
        session = r.session
        cls = session.class_ if session else None
        result.append({
            "attendance_id": r.id,
            "session_id": r.session_id,
            "session_date": session.session_date.isoformat() if session else None,
            "class_id": cls.id if cls else None,
            "subject": cls.subject if cls else None,
            "level": cls.level if cls else None,
            "student_status": r.student_status,
            "check_in_time": r.check_in_time,
            "notes": r.notes,
        })

    counts = {"present": 0, "absent": 0, "late": 0, "medical": 0}
    for r in records:
        if r.student_status in counts:
            counts[r.student_status] += 1
    total = len(records)
    attended = counts["present"] + counts["late"]
    rate = round(attended / total * 100, 1) if total > 0 else 0.0

    return {
        "student_id": student_id,
        "student_name": student.user.full_name if student.user else "Unknown",
        "overall_attendance_rate": rate,
        "total_sessions": total,
        "counts": counts,
        "records": result,
    }


# ── Convenience: generate sessions for a class from its schedule ──────────────

@router.post("/sessions/generate/{class_id}")
def generate_sessions(
    class_id: int,
    from_date: date,
    to_date: date,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """
    Auto-generate ClassSession rows for a class between two dates,
    based on the class's ClassSchedule slots.
    Skips dates where a session already exists.
    """
    _require_admin_or_tutor(current_user)

    cls = db.query(models.Class).filter(models.Class.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    ensure_can_manage_class(current_user, cls)

    from datetime import timedelta

    DAY_MAP = {
        "Monday": 0, "Tuesday": 1, "Wednesday": 2, "Thursday": 3,
        "Friday": 4, "Saturday": 5, "Sunday": 6,
    }

    created = 0
    skipped = 0
    current = from_date

    while current <= to_date:
        for slot in cls.schedules:
            if DAY_MAP.get(slot.day_of_week) == current.weekday():
                existing = (
                    db.query(models.ClassSession)
                    .filter(
                        models.ClassSession.class_id == class_id,
                        models.ClassSession.session_date == current,
                    )
                    .first()
                )
                if existing:
                    skipped += 1
                else:
                    db.add(models.ClassSession(
                        class_id=class_id,
                        session_date=current,
                        start_time=slot.start_time,
                        end_time=slot.end_time,
                        status="pending",
                    ))
                    created += 1
        current += timedelta(days=1)

    db.commit()
    return {"created": created, "skipped": skipped}
