from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import User, Tutor, Student, Parent, ParentStudent, Class, Enrollment
from backend.schemas import UserCreate, UserOut
from backend.auth import hash_password, create_invite_token
from backend.config import FRONTEND_URL
from backend.dependencies import require_admin

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/", response_model=list[UserOut])
def get_all_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    return db.query(User).all()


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
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.post("/create", response_model=UserOut, status_code=201)
def admin_create_user(
    data: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """Admin-only: create any role account."""
    existing = db.query(User).filter(User.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        email=data.email,
        hashed_password=hash_password(data.password),
        full_name=data.full_name,
        role=data.role,
    )
    db.add(user)
    db.flush()

    if data.role == "tutor":
        db.add(Tutor(user_id=user.id, subjects=""))
    elif data.role == "student":
        db.add(Student(user_id=user.id, level=""))
    elif data.role == "parent":
        db.add(Parent(user_id=user.id))

    db.commit()
    db.refresh(user)
    return user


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
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = False
    db.commit()
    return {"ok": True}


@router.patch("/{user_id}/activate")
def activate_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = True
    db.commit()
    return {"ok": True}
