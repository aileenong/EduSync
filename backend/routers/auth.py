from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import User, Student, Parent, ParentStudent
from backend.schemas import UserCreate, UserOut, LoginRequest, TokenResponse, ParentRegisterRequest
from backend.auth import hash_password, verify_password, create_access_token, decode_invite_token
from backend.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return TokenResponse(access_token=token, role=user.role, full_name=user.full_name or "")

@router.post("/register-parent", response_model=UserOut, status_code=201)
def register_parent(data: ParentRegisterRequest, db: Session = Depends(get_db)):
    """
    Parent registers via a signed invite link.
    The invite token encodes the student_id — parent is auto-linked on registration.
    """
    payload = decode_invite_token(data.invite_token)
    if not payload:
        raise HTTPException(status_code=400, detail="Invalid or expired invite link. Please ask the admin for a new one.")

    student_id = payload.get("student_id")
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    existing = db.query(User).filter(User.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Create parent user
    user = User(
        email=data.email,
        hashed_password=hash_password(data.password),
        full_name=data.full_name,
        role="parent",
    )
    db.add(user)
    db.flush()

    # Create parent profile
    parent = Parent(user_id=user.id, phone=data.phone)
    db.add(parent)
    db.flush()

    # Link parent to student
    db.add(ParentStudent(parent_id=parent.id, student_id=student_id))

    db.commit()
    db.refresh(user)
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
