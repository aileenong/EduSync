from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session, object_session
from typing import List
import csv, io, secrets, string
from backend.database import get_db
from pydantic import BaseModel
from typing import Optional
from datetime import date as date_type
from backend.models import User, Student, Tutor, Parent, ParentStudent, Membership
from backend.centre_access import add_member, membership_here
from backend.schemas import StudentCreate, StudentOut, StudentBulkRow, StudentUpdate
from backend.auth import hash_password, create_invite_token
from backend.config import FRONTEND_URL
from backend.dependencies import require_admin, get_current_user
from backend.permissions import ensure_can_view_student

router = APIRouter(prefix="/students", tags=["students"])


def generate_admission_no(db: Session, prefix: str = "STU") -> str:
    while True:
        suffix = ''.join(secrets.choice(string.digits) for _ in range(5))
        no = f"{prefix}{suffix}"
        if not db.query(Student).filter(Student.admission_no == no).first():
            return no


def generate_temp_password(length: int = 10) -> str:
    chars = string.ascii_letters + string.digits
    return ''.join(secrets.choice(chars) for _ in range(length))


def create_student_record(data: dict, db: Session):
    """Shared logic for single and bulk student creation."""
    email = data["email"].strip()
    user = db.query(User).filter(User.email == email).first()
    if user and membership_here(db, user.id):
        raise HTTPException(status_code=400, detail=f"{email} already has an account at this centre")

    if user:
        # Existing login (e.g. from another centre): reuse it, keep its password
        password = "(existing login — unchanged)"
    else:
        password = data.get("password") or generate_temp_password()
        user = User(email=email, hashed_password=hash_password(password), full_name=data["full_name"])
        db.add(user)
        db.flush()
    add_member(db, user, "student")

    admission_no = generate_admission_no(db)
    student = Student(
        user_id=user.id,
        admission_no=admission_no,
        level=data.get("level", ""),
        phone=data.get("phone"),
        address=data.get("address"),
        date_of_birth=data.get("date_of_birth"),
    )
    db.add(student)
    db.flush()
    return student, user, password


@router.get("/", response_model=List[StudentOut])
def get_students(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    return (db.query(Student)
            .join(Membership, Membership.user_id == Student.user_id)
            .filter(Membership.is_active == True).all())


class FamilyResultOut(BaseModel):
    id:        int
    class_id:  Optional[int]
    subject:   Optional[str]
    title:     Optional[str]
    score:     Optional[float]
    max_score: Optional[float]
    date:      Optional[date_type]
    remarks:   Optional[str]


class FamilyMemberOut(BaseModel):
    student_id:   int
    full_name:    Optional[str]
    level:        Optional[str]
    admission_no: Optional[str]
    class_ids:    List[int]
    results:      List[FamilyResultOut]


@router.get("/me/family", response_model=List[FamilyMemberOut])
def my_family(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    For a parent: each linked child. For a student: themself.
    Each with their active class IDs and assessment results (newest first).
    """
    if current_user.role == "parent":
        parent = current_user.parent_profile
        students = [ps.student for ps in parent.children if ps.student] if parent else []
    elif current_user.role == "student":
        students = [current_user.student_profile] if current_user.student_profile else []
    else:
        raise HTTPException(status_code=403, detail="Only parents and students have a family view")

    out = []
    for st in sorted(students, key=lambda x: (x.user.full_name or "") if x.user else ""):
        m = membership_here(db, st.user_id)
        if not st.user or not (m and m.is_active):
            continue
        class_ids = [e.class_id for e in st.enrollments if e.is_active]
        visible = [r for r in st.results if r.assessment is None or r.assessment.is_published]
        results = sorted(visible, key=lambda r: (r.date is not None, r.date), reverse=True)
        out.append(FamilyMemberOut(
            student_id=st.id, full_name=st.user.full_name, level=st.level,
            admission_no=st.admission_no, class_ids=class_ids,
            results=[FamilyResultOut(
                id=r.id, class_id=r.class_id,
                subject=r.class_.subject if r.class_ else None,
                title=r.title, score=r.score, max_score=r.max_score,
                date=r.date, remarks=r.remarks,
            ) for r in results],
        ))
    return out


@router.get("/{student_id}", response_model=StudentOut)
def get_student(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    ensure_can_view_student(db, current_user, student_id)
    return student


@router.post("/", response_model=StudentOut, status_code=201)
def create_student(
    data: StudentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    student, user, password = create_student_record(data.model_dump(), db)
    db.commit()
    db.refresh(student)

    invite_url = None
    if data.send_parent_invite:
        token = create_invite_token(student_id=student.id)
        invite_url = f"{FRONTEND_URL}/register-parent?token={token}"

    result = StudentOut.model_validate(student)
    return result


@router.post("/bulk", status_code=201)
def bulk_create_students(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload a CSV file to bulk create students.
    Required columns: full_name, email, level
    Optional: date_of_birth (YYYY-MM-DD), phone, address
    """
    content = file.file.read().decode("utf-8")
    reader = csv.DictReader(io.StringIO(content))

    created = []
    errors  = []

    for i, row in enumerate(reader, start=2):
        try:
            row = {k.strip().lower(): v.strip() for k, v in row.items()}
            student, user, password = create_student_record(row, db)
            created.append({
                "row": i,
                "name": user.full_name,
                "email": user.email,
                "admission_no": student.admission_no,
                "temp_password": password
            })
        except HTTPException as e:
            errors.append({"row": i, "error": e.detail})
        except Exception as e:
            errors.append({"row": i, "error": str(e)})

    db.commit()
    return {
        "created": len(created),
        "errors": len(errors),
        "records": created,
        "error_details": errors
    }


@router.post("/{student_id}/invite-parent")
def invite_parent(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    token = create_invite_token(student_id=student_id)
    invite_url = f"{FRONTEND_URL}/register-parent?token={token}"

    return {
        "invite_url": invite_url,
        "student_id": student_id,
        "student_name": student.user.full_name,
        "admission_no": student.admission_no,
        "expires_in": "48 hours"
    }


@router.patch("/{student_id}", response_model=StudentOut)
def update_student(
    student_id: int,
    data: StudentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    # Update User fields
    if data.full_name is not None:
        student.user.full_name = data.full_name

    # Update Student fields
    if data.level is not None:
        student.level = data.level
    if data.phone is not None:
        student.phone = data.phone
    if data.address is not None:
        student.address = data.address
    if data.date_of_birth is not None:
        student.date_of_birth = data.date_of_birth

    db.commit()
    db.refresh(student)
    return student


@router.delete("/{student_id}")
def deactivate_student(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    m = membership_here(db, student.user_id)      # this centre only
    if m:
        m.is_active = False
    db.commit()
    return {"ok": True}


# ── Parent / guardian links ───────────────────────────────

class ParentLinkOut(BaseModel):
    parent_id: int
    user_id:   int
    full_name: Optional[str]
    email:     str
    phone:     Optional[str]
    is_active: bool


class ParentLinkCreate(BaseModel):
    email: str


def _parent_links(student: Student) -> list:
    out = []
    for ps in student.parents:
        parent = ps.parent
        if parent and parent.user:
            out.append(ParentLinkOut(
                parent_id=parent.id, user_id=parent.user.id,
                full_name=parent.user.full_name, email=parent.user.email,
                phone=parent.phone,
                is_active=bool((membership_here(object_session(student), parent.user_id) or Membership(is_active=False)).is_active),
            ))
    return out


def _get_student_or_404(db: Session, student_id: int) -> Student:
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    return student


@router.get("/{student_id}/parents", response_model=List[ParentLinkOut])
def list_student_parents(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    return _parent_links(_get_student_or_404(db, student_id))


@router.post("/{student_id}/parents", response_model=List[ParentLinkOut], status_code=201)
def link_existing_parent(
    student_id: int,
    data: ParentLinkCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """Link a parent who already has an account (e.g. a sibling's parent)."""
    student = _get_student_or_404(db, student_id)
    user = db.query(User).filter(User.email == data.email.strip()).first()
    if not user:
        raise HTTPException(status_code=404,
            detail="No account with that email. Use 'Create invite link' for a new parent.")
    m = membership_here(db, user.id)
    if m and m.role != "parent":
        raise HTTPException(status_code=400, detail=f"That account is a {m.role} here, not a parent")
    if not m:
        add_member(db, user, "parent")      # a parent from another centre joins this one

    parent = user.parent_profile
    if not parent:
        parent = Parent(user_id=user.id)
        db.add(parent)
        db.flush()

    exists = db.query(ParentStudent).filter(
        ParentStudent.parent_id == parent.id, ParentStudent.student_id == student.id).first()
    if exists:
        raise HTTPException(status_code=400, detail="This parent is already linked to the student")

    db.add(ParentStudent(parent_id=parent.id, student_id=student.id))
    db.commit()
    db.refresh(student)
    return _parent_links(student)


@router.delete("/{student_id}/parents/{parent_id}", response_model=List[ParentLinkOut])
def unlink_parent(
    student_id: int,
    parent_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """Remove the link only; the parent's account stays."""
    student = _get_student_or_404(db, student_id)
    links = db.query(ParentStudent).filter(
        ParentStudent.parent_id == parent_id, ParentStudent.student_id == student_id).all()
    if not links:
        raise HTTPException(status_code=404, detail="Link not found")
    for link in links:
        db.delete(link)
    db.commit()
    db.refresh(student)
    return _parent_links(student)

