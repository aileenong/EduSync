"""
Per-record access checks.

Role dependencies (require_admin etc.) answer "may this kind of user call this
endpoint?". The helpers here answer "may THIS user see THIS record?" so that a
parent can't read another family's invoice by changing the ID in the URL.
"""
from typing import Optional, Set

from fastapi import HTTPException
from sqlalchemy.orm import Session

from backend.models import User, Class, Enrollment


def _forbidden(detail: str = "You do not have access to this record"):
    raise HTTPException(status_code=403, detail=detail)


def visible_student_ids(db: Session, user: User) -> Optional[Set[int]]:
    """Student IDs this user may see. None means 'all' (admin)."""
    if user.role == "admin":
        return None
    if user.role == "student":
        return {user.student_profile.id} if user.student_profile else set()
    if user.role == "parent":
        parent = user.parent_profile
        return {ps.student_id for ps in parent.children} if parent else set()
    if user.role == "tutor":
        tutor = user.tutor_profile
        if not tutor:
            return set()
        rows = (
            db.query(Enrollment.student_id)
            .join(Class, Class.id == Enrollment.class_id)
            .filter(Class.tutor_id == tutor.id, Enrollment.is_active == True)
            .all()
        )
        return {r[0] for r in rows}
    return set()


def ensure_can_view_student(db: Session, user: User, student_id: int) -> None:
    ids = visible_student_ids(db, user)
    if ids is not None and student_id not in ids:
        _forbidden()


def ensure_can_view_finance(db: Session, user: User, student_id: int) -> None:
    """Invoices/fees: admin, the student, or their parent. Never tutors."""
    if user.role == "tutor":
        _forbidden("Tutors cannot access fee records")
    ensure_can_view_student(db, user, student_id)


def tutor_owns_class(user: User, cls: Class) -> bool:
    tutor = user.tutor_profile
    return bool(tutor and cls.tutor_id == tutor.id)


def ensure_can_manage_class(user: User, cls: Class) -> None:
    """Write access to a class's sessions/attendance/results: admin, or its own tutor."""
    if user.role == "admin":
        return
    if user.role == "tutor" and tutor_owns_class(user, cls):
        return
    _forbidden("You can only manage your own classes")


def ensure_can_view_class(db: Session, user: User, cls: Class) -> None:
    """Read access: admin, its tutor, or an enrolled student / their parent."""
    if user.role == "admin":
        return
    if user.role == "tutor":
        if tutor_owns_class(user, cls):
            return
        _forbidden()
    ids = visible_student_ids(db, user) or set()
    enrolled = (
        db.query(Enrollment.id)
        .filter(
            Enrollment.class_id == cls.id,
            Enrollment.student_id.in_(ids),
            Enrollment.is_active == True,
        )
        .first()
        if ids else None
    )
    if not enrolled:
        _forbidden()
