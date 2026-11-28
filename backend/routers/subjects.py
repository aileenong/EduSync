from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
import csv, io
from backend.database import get_db
from backend.models import Subject, Syllabus, Topic, User
from backend.schemas import (
    SubjectCreate, SubjectOut,
    SyllabusCreate, SyllabusOut,
    TopicCreate, TopicOut
)
from backend.dependencies import require_admin, get_current_user

router = APIRouter(prefix="/subjects", tags=["subjects"])


# ── Subjects ──────────────────────────────────────────────

@router.get("/", response_model=List[SubjectOut])
def get_subjects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(Subject).filter(Subject.is_active == True).all()


@router.post("/", response_model=SubjectOut, status_code=201)
def create_subject(
    data: SubjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    existing = db.query(Subject).filter(Subject.code == data.code.upper()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Subject code already exists")
    subject = Subject(name=data.name, code=data.code.upper())
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return subject


@router.delete("/{subject_id}")
def delete_subject(
    subject_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    subject.is_active = False
    db.commit()
    return {"ok": True}


# ── Syllabuses ────────────────────────────────────────────

@router.get("/syllabuses", response_model=List[SyllabusOut])
def get_syllabuses(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(Syllabus).filter(Syllabus.is_active == True).all()


@router.post("/syllabuses", response_model=SyllabusOut, status_code=201)
def create_syllabus(
    data: SyllabusCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    syllabus = Syllabus(**data.model_dump())
    db.add(syllabus)
    db.commit()
    db.refresh(syllabus)
    return syllabus


@router.get("/syllabuses/{syllabus_id}/topics", response_model=List[TopicOut])
def get_topics(
    syllabus_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(Topic).filter(
        Topic.syllabus_id == syllabus_id,
        Topic.is_active == True
    ).order_by(Topic.sequence).all()


# ── Topics ────────────────────────────────────────────────

@router.post("/topics", response_model=TopicOut, status_code=201)
def create_topic(
    data: TopicCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    topic = Topic(**data.model_dump())
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return topic


@router.post("/topics/bulk", status_code=201)
def bulk_create_topics(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload CSV to bulk create topics.
    Required columns: syllabus_id, name, sequence
    Optional: description
    """
    content = file.file.read().decode("utf-8")
    reader = csv.DictReader(io.StringIO(content))

    created = []
    errors  = []

    for i, row in enumerate(reader, start=2):
        try:
            row = {k.strip().lower(): v.strip() for k, v in row.items()}
            topic = Topic(
                syllabus_id=int(row["syllabus_id"]),
                name=row["name"],
                sequence=int(row.get("sequence", 1)),
                description=row.get("description"),
            )
            db.add(topic)
            db.flush()
            created.append({"row": i, "name": topic.name})
        except Exception as e:
            errors.append({"row": i, "error": str(e)})

    db.commit()
    return {"created": len(created), "errors": len(errors), "error_details": errors}
