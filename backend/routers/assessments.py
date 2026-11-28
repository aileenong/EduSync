"""
Assessments + gradebook.

  GET    /assessments?class_id=           list (admin: all, tutor: own classes)
  POST   /assessments                     create (draft)
  PATCH  /assessments/{id}                edit title / date / max score / topic
  DELETE /assessments/{id}                delete with its scores
  GET    /assessments/{id}/grades         roster with scores
  PUT    /assessments/{id}/grades         save scores (blank score = remove)
  POST   /assessments/{id}/publish        parents/students can now see it
  POST   /assessments/{id}/unpublish      hide again
"""
import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import Assessment, Class, Enrollment, Result, Student, User
from backend.dependencies import require_admin_or_tutor
from backend.permissions import ensure_can_manage_class

router = APIRouter(prefix="/assessments", tags=["assessments"])


# ── Schemas ───────────────────────────────────────────────

class AssessmentCreate(BaseModel):
    class_id:  int
    title:     str
    date:      datetime.date
    max_score: float = 100
    topic_id:  Optional[int] = None


class AssessmentUpdate(BaseModel):
    title:     Optional[str] = None
    date:      Optional[datetime.date] = None
    max_score: Optional[float] = None
    topic_id:  Optional[int] = None


class AssessmentOut(BaseModel):
    id:           int
    class_id:     int
    class_label:  str
    title:        str
    date:         datetime.date
    max_score:    float
    topic_id:     Optional[int]
    is_published: bool
    published_at: Optional[datetime.datetime]
    graded:       int
    enrolled:     int
    average:      Optional[float]      # percentage
    highest:      Optional[float]
    lowest:       Optional[float]


class GradeIn(BaseModel):
    student_id: int
    score:      Optional[float] = None   # None / blank = no score (removes it)
    remarks:    Optional[str] = None


class GradesSave(BaseModel):
    grades: List[GradeIn]


class GradeRow(BaseModel):
    student_id:   int
    full_name:    Optional[str]
    admission_no: Optional[str]
    enrolled:     bool
    score:        Optional[float]
    remarks:      Optional[str]


class GradebookOut(BaseModel):
    assessment: AssessmentOut
    rows:       List[GradeRow]


# ── Helpers ───────────────────────────────────────────────

def _get(db: Session, user: User, assessment_id: int) -> Assessment:
    a = db.query(Assessment).filter(Assessment.id == assessment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assessment not found")
    ensure_can_manage_class(user, a.class_)
    return a


def _enrolled_ids(db: Session, class_id: int) -> set:
    rows = db.query(Enrollment.student_id).filter(
        Enrollment.class_id == class_id, Enrollment.is_active == True).all()
    return {r[0] for r in rows}


def _out(db: Session, a: Assessment) -> AssessmentOut:
    scores = [r.score for r in a.results if r.score is not None]
    pct = [s / a.max_score * 100 for s in scores] if a.max_score else []
    cls = a.class_
    return AssessmentOut(
        id=a.id, class_id=a.class_id,
        class_label=f"{cls.subject} ({cls.level})" if cls else "",
        title=a.title, date=a.date, max_score=a.max_score, topic_id=a.topic_id,
        is_published=bool(a.is_published), published_at=a.published_at,
        graded=len(scores), enrolled=len(_enrolled_ids(db, a.class_id)),
        average=round(sum(pct) / len(pct), 1) if pct else None,
        highest=max(scores) if scores else None,
        lowest=min(scores) if scores else None,
    )


def _check_max(max_score: float):
    if max_score is None or max_score <= 0:
        raise HTTPException(status_code=400, detail="Max score must be more than 0")


# ── Endpoints ─────────────────────────────────────────────

@router.get("/", response_model=List[AssessmentOut])
def list_assessments(
    class_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor),
):
    q = db.query(Assessment)
    if class_id is not None:
        q = q.filter(Assessment.class_id == class_id)
    if current_user.role == "tutor":
        tutor = current_user.tutor_profile
        if not tutor:
            return []
        q = q.join(Class, Class.id == Assessment.class_id).filter(Class.tutor_id == tutor.id)
    items = q.order_by(Assessment.date.desc(), Assessment.id.desc()).all()
    return [_out(db, a) for a in items]


@router.post("/", response_model=AssessmentOut, status_code=201)
def create_assessment(
    data: AssessmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor),
):
    cls = db.query(Class).filter(Class.id == data.class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    ensure_can_manage_class(current_user, cls)
    _check_max(data.max_score)
    if not data.title.strip():
        raise HTTPException(status_code=400, detail="Title is required")

    a = Assessment(class_id=cls.id, title=data.title.strip(), date=data.date,
                   max_score=data.max_score, topic_id=data.topic_id,
                   is_published=False, created_by=current_user.id)
    db.add(a)
    db.commit()
    db.refresh(a)
    return _out(db, a)


@router.patch("/{assessment_id}", response_model=AssessmentOut)
def update_assessment(
    assessment_id: int,
    data: AssessmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor),
):
    a = _get(db, current_user, assessment_id)
    if data.max_score is not None:
        _check_max(data.max_score)
        too_high = [r for r in a.results if r.score is not None and r.score > data.max_score]
        if too_high:
            raise HTTPException(status_code=400,
                detail=f"{len(too_high)} score(s) are above {data.max_score:g}. Fix them first.")
        a.max_score = data.max_score
    if data.title is not None:
        if not data.title.strip():
            raise HTTPException(status_code=400, detail="Title is required")
        a.title = data.title.strip()
    if data.date is not None:
        a.date = data.date
    if data.topic_id is not None:
        a.topic_id = data.topic_id
    # keep the copies on each result row in sync
    for r in a.results:
        r.title, r.date, r.max_score, r.topic_id = a.title, a.date, a.max_score, a.topic_id
    db.commit()
    db.refresh(a)
    return _out(db, a)


@router.delete("/{assessment_id}")
def delete_assessment(
    assessment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor),
):
    a = _get(db, current_user, assessment_id)
    n = len(a.results)
    db.delete(a)
    db.commit()
    return {"ok": True, "deleted_scores": n}


@router.get("/{assessment_id}/grades", response_model=GradebookOut)
def get_grades(
    assessment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor),
):
    a = _get(db, current_user, assessment_id)
    enrolled = _enrolled_ids(db, a.class_id)
    by_student = {r.student_id: r for r in a.results}
    ids = enrolled | set(by_student)          # include students who left but have a score
    students = db.query(Student).filter(Student.id.in_(ids)).all() if ids else []
    rows = []
    for st in students:
        r = by_student.get(st.id)
        rows.append(GradeRow(
            student_id=st.id,
            full_name=st.user.full_name if st.user else None,
            admission_no=st.admission_no,
            enrolled=st.id in enrolled,
            score=r.score if r else None,
            remarks=r.remarks if r else None,
        ))
    rows.sort(key=lambda x: (not x.enrolled, (x.full_name or "").lower()))
    return GradebookOut(assessment=_out(db, a), rows=rows)


@router.put("/{assessment_id}/grades", response_model=GradebookOut)
def save_grades(
    assessment_id: int,
    data: GradesSave,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor),
):
    a = _get(db, current_user, assessment_id)
    enrolled = _enrolled_ids(db, a.class_id)
    by_student = {r.student_id: r for r in a.results}

    errors = []
    for g in data.grades:
        if g.student_id not in enrolled and g.student_id not in by_student:
            errors.append(f"Student {g.student_id} is not in this class")
        elif g.score is not None and not (0 <= g.score <= a.max_score):
            errors.append(f"Score {g.score:g} for student {g.student_id} must be 0–{a.max_score:g}")
    if errors:
        raise HTTPException(status_code=400, detail="; ".join(errors))

    for g in data.grades:
        r = by_student.get(g.student_id)
        remarks = (g.remarks or "").strip() or None
        if g.score is None:
            if r:
                db.delete(r)          # blank score = no result
            continue
        if r:
            r.score, r.remarks = g.score, remarks
        else:
            db.add(Result(
                student_id=g.student_id, class_id=a.class_id, assessment_id=a.id,
                topic_id=a.topic_id, title=a.title, score=g.score,
                max_score=a.max_score, date=a.date, remarks=remarks,
            ))
    db.commit()
    db.expire_all()
    return get_grades(assessment_id, db, current_user)


@router.post("/{assessment_id}/publish", response_model=AssessmentOut)
def publish(
    assessment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor),
):
    a = _get(db, current_user, assessment_id)
    a.is_published = True
    a.published_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(a)
    return _out(db, a)


@router.post("/{assessment_id}/unpublish", response_model=AssessmentOut)
def unpublish(
    assessment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor),
):
    a = _get(db, current_user, assessment_id)
    a.is_published = False
    a.published_at = None
    db.commit()
    db.refresh(a)
    return _out(db, a)
