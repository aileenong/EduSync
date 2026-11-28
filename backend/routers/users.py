import secrets
import string

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import User, Tutor, Student, Parent, ParentStudent, Class, Enrollment, Membership
from backend.schemas import UserCreate, UserOut
from backend.auth import hash_password, create_invite_token
from backend.config import FRONTEND_URL
from backend.dependencies import require_admin
from backend.centre_access import add_member

router = APIRouter(prefix="/users", tags=["users"])

ROLES = ("admin", "tutor", "parent", "student")


def _out(user: User, m: Membership) -> UserOut:
    """A user as seen at this centre: role and active status come from the membership."""
    return UserOut(id=user.id, email=user.email, full_name=user.full_name,
                   role=m.role, is_active=bool(m.is_active and user.is_active),
                   created_at=m.created_at or user.created_at)


def _member_or_404(db: Session, user_id: int) -> Membership:
    m = db.query(Membership).filter(Membership.user_id == user_id).first()   # this centre only
    if not m:
        raise HTTPException(status_code=404, detail="User not found")
    return m


@router.get("/", response_model=list[UserOut])
def get_all_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """Everyone with a role at this centre (active and inactive)."""
    members = db.query(Membership).order_by(Membership.created_at).all()
    return [_out(m.user, m) for m in members]


@router.get("/links")
def get_user_links(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    One-line relationship summary per user, for the User Management list.
    Returns {user_id: {"text": str, "warn": bool}}; admins are omitted.
    """
    out = {}

    for parent in db.query(Parent).all():
        names = [ps.student.user.full_name for ps in parent.children
                 if ps.student and ps.student.user]
        out[parent.user_id] = ({"text": "Parent of " + ", ".join(names), "warn": False}
                               if names else {"text": "No child linked", "warn": True})

    for student in db.query(Student).all():
        names = [ps.parent.user.full_name for ps in student.parents
                 if ps.parent and ps.parent.user]
        out[student.user_id] = ({"text": "Child of " + ", ".join(names), "warn": False}
                                if names else {"text": "No parent linked", "warn": True})

    for tutor in db.query(Tutor).all():
        classes = [c for c in tutor.classes if c.is_active]
        class_ids = [c.id for c in classes]
        n_students = (
            db.query(Enrollment.student_id)
            .filter(Enrollment.class_id.in_(class_ids), Enrollment.is_active == True)
            .distinct().count()
        ) if class_ids else 0
        out[tutor.user_id] = {
            "text": f"{len(classes)} class{'es' if len(classes) != 1 else ''} · "
                    f"{n_students} student{'s' if n_students != 1 else ''}",
            "warn": len(classes) == 0,
        }
    return out


@router.get("/{user_id}", response_model=UserOut)
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    m = _member_or_404(db, user_id)
    return _out(m.user, m)


@router.post("/create", response_model=UserOut, status_code=201)
def admin_create_user(
    data: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Admin-only: give someone a role at this centre.
    If the email already has a login (e.g. from another centre), that login is
    added to this centre and keeps its existing password.
    """
    if data.role not in ROLES:
        raise HTTPException(status_code=400, detail=f"Role must be one of {', '.join(ROLES)}")
    email = data.email.strip()
    user = db.query(User).filter(User.email == email).first()
    if user and db.query(Membership).filter(Membership.user_id == user.id).first():
        raise HTTPException(status_code=400, detail="This person already has an account at this centre")
    if not user:
        user = User(email=email, hashed_password=hash_password(data.password), full_name=data.full_name)
        db.add(user)
        db.flush()

    m = add_member(db, user, data.role)
    if data.role == "tutor":
        db.add(Tutor(user_id=user.id, subjects=""))
    elif data.role == "student":
        db.add(Student(user_id=user.id, level=data.level or ""))
    elif data.role == "parent":
        db.add(Parent(user_id=user.id))

    db.commit()
    db.refresh(m)
    return _out(user, m)


@router.post("/{student_id}/invite-parent")
def invite_parent(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Admin generates a signed invite link for a parent.
    Token encodes the student_id and expires in 48 hours.
    """
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    token = create_invite_token(student_id=student_id)
    invite_url = f"{FRONTEND_URL}/register-parent?token={token}"

    return {
        "invite_url": invite_url,
        "student_id": student_id,
        "student_name": student.user.full_name,
        "expires_in": "48 hours"
    }


@router.patch("/{user_id}/deactivate")
def deactivate_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """Removes access to THIS centre only; their login still works at other centres."""
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You can't deactivate yourself")
    m = _member_or_404(db, user_id)
    m.is_active = False
    db.commit()
    return {"ok": True}


@router.patch("/{user_id}/activate")
def activate_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    m = _member_or_404(db, user_id)
    m.is_active = True
    db.commit()
    return {"ok": True}


@router.post("/{user_id}/reset-password")
def reset_password(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Sets a new temporary password and returns it ONCE, for the admin to pass on.
    Admins and super-admins can only be reset by a super-admin, because their
    login may also open other centres.
    """
    m = _member_or_404(db, user_id)
    target = m.user
    is_admin_anywhere = target.is_superadmin or (
        db.query(Membership).execution_options(all_centres=True)
        .filter(Membership.user_id == target.id, Membership.role == "admin").first() is not None)
    if is_admin_anywhere and not current_user.is_superadmin and target.id != current_user.id:
        raise HTTPException(status_code=403,
                            detail="Only a super-admin can reset another admin's password")
    alphabet = string.ascii_letters + string.digits
    temp = "".join(secrets.choice(alphabet) for _ in range(10))
    target.hashed_password = hash_password(temp)
    db.commit()
    return {"ok": True, "email": target.email, "temporary_password": temp}
