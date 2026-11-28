from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
import csv, io
from backend.database import get_db
from backend.models import Class, ClassSchedule, Enrollment, User, Tutor, Room, Student
from backend.schemas import (
    ClassCreate, ClassOut, EnrollmentCreate, EnrollmentOut,
    EnrollmentWithStudent, EnrollmentWithClass
)
from datetime import datetime
import logging
from backend.dependencies import get_current_user, require_admin, require_admin_or_tutor
from backend.permissions import ensure_can_view_class, ensure_can_manage_class

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/classes", tags=["classes"])


def _branch_of_room(db: Session, room_id):
    """A class is in the same branch as its room (None = centre's default branch)."""
    if not room_id:
        return None
    room = db.query(Room).filter(Room.id == room_id).first()
    return room.branch_id if room else None


def _build_class(data: ClassCreate, db: Session) -> Class:
    cls = Class(
        subject=data.subject,
        level=data.level,
        tutor_id=data.tutor_id,
        room_id=data.room_id,
        branch_id=_branch_of_room(db, data.room_id),
        syllabus_id=data.syllabus_id,
        max_students=data.max_students,
    )
    db.add(cls)
    db.flush()
    for slot in data.schedules:
        db.add(ClassSchedule(
            class_id=cls.id,
            day_of_week=slot.day_of_week,
            start_time=slot.start_time,
            end_time=slot.end_time,
        ))
    return cls


@router.get("/", response_model=List[ClassOut])
def get_classes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == "admin":
        return db.query(Class).filter(Class.is_active == True).all()
    elif current_user.role == "tutor":
        tutor = current_user.tutor_profile
        if not tutor:
            return []
        return db.query(Class).filter(
            Class.tutor_id == tutor.id, Class.is_active == True).all()
    elif current_user.role == "student":
        student = current_user.student_profile
        if not student:
            return []
        enrollments = db.query(Enrollment).filter(
            Enrollment.student_id == student.id, Enrollment.is_active == True).all()
        class_ids = [e.class_id for e in enrollments]
        return db.query(Class).filter(Class.id.in_(class_ids)).all()
    elif current_user.role == "parent":
        parent = current_user.parent_profile
        if not parent:
            return []
        student_ids = [ps.student_id for ps in parent.children]
        enrollments = db.query(Enrollment).filter(
            Enrollment.student_id.in_(student_ids), Enrollment.is_active == True).all()
        class_ids = list({e.class_id for e in enrollments})
        return db.query(Class).filter(Class.id.in_(class_ids)).all()
    return []


@router.get("/{class_id}", response_model=ClassOut)
def get_class(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    cls = db.query(Class).filter(Class.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    ensure_can_view_class(db, current_user, cls)
    return cls


@router.post("/", response_model=ClassOut, status_code=201)
def create_class(
    data: ClassCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    cls = _build_class(data, db)
    db.commit()
    db.refresh(cls)
    return cls


@router.put("/{class_id}", response_model=ClassOut)
def update_class(
    class_id: int,
    data: ClassCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    cls = db.query(Class).filter(Class.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")

    cls.subject = data.subject
    cls.level = data.level
    cls.tutor_id = data.tutor_id
    cls.room_id = data.room_id
    if data.room_id:
        cls.branch_id = _branch_of_room(db, data.room_id)
    cls.syllabus_id = data.syllabus_id
    cls.max_students = data.max_students

    # Replace schedules
    db.query(ClassSchedule).filter(ClassSchedule.class_id == class_id).delete()
    for slot in data.schedules:
        db.add(ClassSchedule(
            class_id=cls.id,
            day_of_week=slot.day_of_week,
            start_time=slot.start_time,
            end_time=slot.end_time,
        ))
    db.commit()
    db.refresh(cls)
    return cls


@router.delete("/{class_id}")
def delete_class(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    cls = db.query(Class).filter(Class.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    cls.is_active = False
    db.commit()
    return {"ok": True}


@router.post("/bulk", status_code=201)
def bulk_create_classes(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    content = file.file.read().decode("utf-8")
    reader = csv.DictReader(io.StringIO(content))
    created, errors = [], []

    for i, row in enumerate(reader, start=2):
        try:
            row = {k.strip().lower(): v.strip() for k, v in row.items()}
            tutor_user = db.query(User).filter(User.email == row["tutor_email"]).first()
            if not tutor_user or not tutor_user.tutor_profile:
                raise ValueError(f"Tutor not found: {row['tutor_email']}")
            room_id = None
            if row.get("room_name"):
                room = db.query(Room).filter(Room.name == row["room_name"]).first()
                if room:
                    room_id = room.id
            cls = Class(
                subject=row["subject"], level=row["level"],
                tutor_id=tutor_user.tutor_profile.id, room_id=room_id,
                max_students=int(row.get("max_students", 15)),
            )
            db.add(cls)
            db.flush()
            db.add(ClassSchedule(
                class_id=cls.id,
                day_of_week=row["day_of_week"],
                start_time=row["start_time"],
                end_time=row["end_time"],
            ))
            db.flush()
            created.append({"row": i, "subject": cls.subject})
        except Exception as e:
            errors.append({"row": i, "error": str(e)})

    db.commit()
    return {"created": len(created), "errors": len(errors), "error_details": errors}


# ── Enrollment ────────────────────────────────────────────

@router.get("/{class_id}/students", response_model=List[EnrollmentWithStudent])
def get_class_students(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor)
):
    cls = db.query(Class).filter(Class.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    ensure_can_manage_class(current_user, cls)
    return db.query(Enrollment).filter(
        Enrollment.class_id == class_id,
        Enrollment.is_active == True
    ).all()


@router.post("/{class_id}/enroll", response_model=EnrollmentOut, status_code=201)
def enroll_student(
    class_id: int,
    data: EnrollmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    cls = db.query(Class).filter(Class.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")

    # Check capacity
    enrolled_count = db.query(Enrollment).filter(
        Enrollment.class_id == class_id, Enrollment.is_active == True).count()
    if enrolled_count >= cls.max_students:
        raise HTTPException(status_code=400, detail="Class is full")

    existing = db.query(Enrollment).filter(
        Enrollment.student_id == data.student_id,
        Enrollment.class_id == class_id,
        Enrollment.is_active == True
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Student already enrolled")

    enrollment = Enrollment(student_id=data.student_id, class_id=class_id)
    db.add(enrollment)
    db.commit()
    # Auto-charge registration fee if class has one
    try:
        from backend.models import FeeSchedule, Invoice, InvoiceItem
        reg_schedule = db.query(FeeSchedule).filter(
            FeeSchedule.class_id == class_id,
            FeeSchedule.fee_type == "registration",
            FeeSchedule.is_active == True
        ).first()
        if reg_schedule:
            already = db.query(InvoiceItem).join(Invoice).filter(
                Invoice.student_id == data.student_id,
                InvoiceItem.class_id == class_id,
                InvoiceItem.fee_type == "registration"
            ).first()
            if not already:
                month = datetime.utcnow().strftime("%Y-%m")
                inv = Invoice(
                    student_id=data.student_id,
                    month=month,
                    total=reg_schedule.amount,
                    notes="Registration fee — auto on enrollment"
                )
                db.add(inv)
                db.flush()
                db.add(InvoiceItem(
                    invoice_id=inv.id,
                    class_id=class_id,
                    fee_type="registration",
                    description=f"Registration — {cls.subject} ({cls.level})",
                    amount=reg_schedule.amount,
                    discount_pct=0,
                    final_amount=reg_schedule.amount,
                ))
                db.commit()
    except Exception:
        # don't block enrollment if fee creation fails, but make it visible
        db.rollback()
        logger.exception("Auto registration fee failed for student %s, class %s",
                         data.student_id, class_id)

    db.refresh(enrollment)
    return enrollment


@router.delete("/{class_id}/enroll/{student_id}")
def unenroll_student(
    class_id: int,
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    enrollment = db.query(Enrollment).filter(
        Enrollment.class_id == class_id,
        Enrollment.student_id == student_id,
        Enrollment.is_active == True
    ).first()
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")
    enrollment.is_active = False
    db.commit()
    return {"ok": True}