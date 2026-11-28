from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
import csv, io, secrets, string
from backend.database import get_db
from backend.models import User, Tutor, TutorSubject, Subject
from backend.models import Membership
from backend.centre_access import add_member, membership_here
from backend.schemas import TutorCreate, TutorOut, TutorBulkRow, TutorUpdate
from backend.auth import hash_password
from backend.dependencies import require_admin, get_current_user

router = APIRouter(prefix="/tutors", tags=["tutors"])


def generate_admission_no(db: Session) -> str:
    import secrets, string
    while True:
        suffix = ''.join(secrets.choice(string.digits) for _ in range(5))
        no = f"TUT{suffix}"
        if not db.query(Tutor).filter(Tutor.admission_no == no).first():
            return no


def generate_temp_password(length: int = 10) -> str:
    chars = string.ascii_letters + string.digits
    return ''.join(secrets.choice(chars) for _ in range(length))


def create_tutor_record(data: dict, db: Session):
    email = data["email"].strip()
    user = db.query(User).filter(User.email == email).first()
    if user and membership_here(db, user.id):
        raise HTTPException(status_code=400, detail=f"{email} already has an account at this centre")

    if user:
        # Existing login (e.g. a tutor who also teaches at another centre): reuse it
        password = "(existing login — unchanged)"
    else:
        password = data.get("password") or generate_temp_password()
        user = User(email=email, hashed_password=hash_password(password), full_name=data["full_name"])
        db.add(user)
        db.flush()
    add_member(db, user, "tutor")

    admission_no = generate_admission_no(db)
    tutor = Tutor(
        user_id=user.id,
        admission_no=admission_no,
        phone=data.get("phone"),
        qualifications=data.get("qualifications"),
        subjects=data.get("subjects", ""),
    )
    db.add(tutor)
    db.flush()

    # Link subject IDs if provided
    subject_ids = data.get("subject_ids", [])
    for sid in subject_ids:
        db.add(TutorSubject(tutor_id=tutor.id, subject_id=sid))

    return tutor, user, password


@router.get("/", response_model=List[TutorOut])
def get_tutors(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    return (db.query(Tutor)
            .join(Membership, Membership.user_id == Tutor.user_id)
            .filter(Membership.is_active == True).all())


@router.get("/{tutor_id}", response_model=TutorOut)
def get_tutor(
    tutor_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    if not tutor:
        raise HTTPException(status_code=404, detail="Tutor not found")
    if current_user.role != "admin" and tutor.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have access to this record")
    return tutor


@router.post("/", response_model=TutorOut, status_code=201)
def create_tutor(
    data: TutorCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    tutor, user, password = create_tutor_record(data.model_dump(), db)
    db.commit()
    db.refresh(tutor)
    return tutor


@router.post("/bulk", status_code=201)
def bulk_create_tutors(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload a CSV to bulk create tutors.
    Required columns: full_name, email
    Optional: phone, qualifications, subjects (comma-separated names)
    """
    content = file.file.read().decode("utf-8")
    reader = csv.DictReader(io.StringIO(content))

    created = []
    errors  = []

    for i, row in enumerate(reader, start=2):
        try:
            row = {k.strip().lower(): v.strip() for k, v in row.items()}
            tutor, user, password = create_tutor_record(row, db)
            created.append({
                "row": i,
                "name": user.full_name,
                "email": user.email,
                "admission_no": tutor.admission_no,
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


@router.patch("/{tutor_id}", response_model=TutorOut)
def update_tutor(
    tutor_id: int,
    data: TutorUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    if not tutor:
        raise HTTPException(status_code=404, detail="Tutor not found")

    # Update User fields
    if data.full_name is not None:
        tutor.user.full_name = data.full_name

    # Update Tutor fields
    if data.phone is not None:
        tutor.phone = data.phone
    if data.qualifications is not None:
        tutor.qualifications = data.qualifications

    # Update subjects if provided
    if data.subject_ids is not None:
        # Remove existing subject links and replace
        db.query(TutorSubject).filter(TutorSubject.tutor_id == tutor_id).delete()
        subject_names = []
        for sid in data.subject_ids:
            subj = db.query(Subject).filter(Subject.id == sid).first()
            if subj:
                db.add(TutorSubject(tutor_id=tutor_id, subject_id=sid))
                subject_names.append(subj.name)
        tutor.subjects = ", ".join(subject_names)

    db.commit()
    db.refresh(tutor)
    return tutor


@router.delete("/{tutor_id}")
def deactivate_tutor(
    tutor_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    tutor = db.query(Tutor).filter(Tutor.id == tutor_id).first()
    if not tutor:
        raise HTTPException(status_code=404, detail="Tutor not found")
    m = membership_here(db, tutor.user_id)      # this centre only
    if m:
        m.is_active = False
    db.commit()
    return {"ok": True}