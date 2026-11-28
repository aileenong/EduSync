from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import User, Student, Parent, ParentStudent
from backend.schemas import (UserOut, LoginRequest, TokenResponse, ParentRegisterRequest,
                             SwitchCentreRequest, ChangePasswordRequest)
from backend.auth import hash_password, verify_password, decode_invite_token
from backend.dependencies import get_current_user
from backend.centre_access import token_response, add_member

router = APIRouter(prefix="/auth", tags=["auth"])

MIN_PASSWORD = 8


def _check_new_password(pw: str):
    if len(pw or "") < MIN_PASSWORD:
        raise HTTPException(status_code=400, detail=f"Password must be at least {MIN_PASSWORD} characters")


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.strip()).first()
    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")
    return token_response(db, user, data.centre_id)


@router.post("/switch-centre", response_model=TokenResponse)
def switch_centre(
    data: SwitchCentreRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """New token for another centre this login belongs to."""
    return token_response(db, current_user, data.centre_id)


@router.post("/change-password")
def change_password(
    data: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    _check_new_password(data.new_password)
    if data.new_password == data.current_password:
        raise HTTPException(status_code=400, detail="New password must be different")
    current_user.hashed_password = hash_password(data.new_password)
    db.commit()
    return {"ok": True}


@router.post("/register-parent", response_model=UserOut, status_code=201)
def register_parent(data: ParentRegisterRequest, db: Session = Depends(get_db)):
    """
    Parent registers via a signed invite link.
    The invite token encodes the student_id — parent is auto-linked on registration,
    at the student's centre.
    """
    payload = decode_invite_token(data.invite_token)
    if not payload:
        raise HTTPException(status_code=400, detail="Invalid or expired invite link. Please ask the admin for a new one.")

    student = db.query(Student).filter(Student.id == payload.get("student_id")).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    cid = student.centre_id

    if db.query(User).filter(User.email == data.email.strip()).first():
        raise HTTPException(status_code=400, detail=(
            "This email already has an account. Log in with it, and ask the centre "
            "to link you to your child (Students → Parents → Link an existing parent)."))
    _check_new_password(data.password)

    user = User(email=data.email.strip(), hashed_password=hash_password(data.password),
                full_name=data.full_name)
    db.add(user)
    db.flush()
    add_member(db, user, "parent", centre_id=cid)
    parent = Parent(user_id=user.id, phone=data.phone, centre_id=cid)
    db.add(parent)
    db.flush()
    db.add(ParentStudent(parent_id=parent.id, student_id=student.id, centre_id=cid))
    db.commit()
    db.refresh(user)
    user.role = "parent"
    return user


@router.get("/validate-invite")
def validate_invite(token: str, db: Session = Depends(get_db)):
    """
    Called by the frontend when the parent lands on the invite page.
    Returns student name so the page can say 'You are registering as parent of X'.
    """
    payload = decode_invite_token(token)
    if not payload:
        raise HTTPException(status_code=400, detail="Invalid or expired invite link")

    student = db.query(Student).filter(Student.id == payload["student_id"]).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    return {
        "valid": True,
        "student_id": student.id,
        "student_name": student.user.full_name
    }


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user
