from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from sqlalchemy import or_
from backend.models import Result, Enrollment, User, Assessment
from backend.schemas import ResultCreate, ResultOut
from backend.dependencies import get_current_user, require_admin_or_tutor

router = APIRouter(prefix="/results", tags=["results"])


def _published_only(q):
    """Parents/students only see scores once the assessment is published."""
    return q.outerjoin(Assessment, Assessment.id == Result.assessment_id).filter(
        or_(Result.assessment_id == None, Assessment.is_published == True))


@router.get("/", response_model=list[ResultOut])
def get_results(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    - Admin: all results
    - Tutor: results for classes they teach
    - Student: their own results
    - Parent: results for their children
    """
    if current_user.role == "admin":
        return db.query(Result).all()

    elif current_user.role == "tutor":
        tutor = current_user.tutor_profile
        if not tutor:
            return []
        class_ids = [c.id for c in tutor.classes]
        return db.query(Result).filter(Result.class_id.in_(class_ids)).all()

    elif current_user.role == "student":
        student = current_user.student_profile
        if not student:
            return []
        return _published_only(db.query(Result).filter(Result.student_id == student.id)).all()

    elif current_user.role == "parent":
        parent = current_user.parent_profile
        if not parent:
            return []
        student_ids = [ps.student_id for ps in parent.children]
        return _published_only(db.query(Result).filter(Result.student_id.in_(student_ids))).all()

    return []


@router.post("/", response_model=ResultOut, status_code=201)
def create_result(
    data: ResultCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor)
):
    # Tutors can only add results for their own classes
    if current_user.role == "tutor":
        tutor = current_user.tutor_profile
        class_ids = [c.id for c in tutor.classes]
        if data.class_id not in class_ids:
            raise HTTPException(status_code=403, detail="You can only add results for your own classes")

    result = Result(**data.model_dump())
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


@router.put("/{result_id}", response_model=ResultOut)
def update_result(
    result_id: int,
    data: ResultCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor)
):
    result = db.query(Result).filter(Result.id == result_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")

    if current_user.role == "tutor":
        tutor = current_user.tutor_profile
        class_ids = [c.id for c in tutor.classes]
        if result.class_id not in class_ids:
            raise HTTPException(status_code=403, detail="You can only edit results for your own classes")

    for k, v in data.model_dump().items():
        setattr(result, k, v)
    db.commit()
    db.refresh(result)
    return result


@router.delete("/{result_id}")
def delete_result(
    result_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_tutor)
):
    result = db.query(Result).filter(Result.id == result_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")

    if current_user.role == "tutor":
        tutor = current_user.tutor_profile
        class_ids = [c.id for c in tutor.classes] if tutor else []
        if result.class_id not in class_ids:
            raise HTTPException(status_code=403, detail="You can only delete results for your own classes")

    db.delete(result)
    db.commit()
    return {"ok": True}