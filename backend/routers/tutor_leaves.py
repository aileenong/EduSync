from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from backend.database import get_db
from backend.models import TutorLeave, Tutor, User
from backend.schemas import TutorLeaveCreate, TutorLeaveUpdate, TutorLeaveOut
from backend.dependencies import get_current_user, require_admin

router = APIRouter(prefix="/tutor-leaves", tags=["tutor-leaves"])


def _enrich(leave: TutorLeave) -> dict:
    d = {
        "id": leave.id,
        "tutor_id": leave.tutor_id,
        "covering_id": leave.covering_id,
        "start_date": leave.start_date,
        "end_date": leave.end_date,
        "reason": leave.reason,
        "notes": leave.notes,
        "status": leave.status,
        "created_at": leave.created_at,
        "tutor_name": leave.tutor.user.full_name if leave.tutor else None,
        "covering_name": leave.covering.user.full_name if leave.covering else None,
    }
    return d


@router.get("/", response_model=List[TutorLeaveOut])
def get_leaves(
    tutor_id: int = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    q = db.query(TutorLeave)
    if tutor_id:
        q = q.filter(TutorLeave.tutor_id == tutor_id)
    leaves = q.order_by(TutorLeave.start_date.desc()).all()
    return [_enrich(l) for l in leaves]


@router.post("/", response_model=TutorLeaveOut, status_code=201)
def create_leave(
    data: TutorLeaveCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    if data.end_date < data.start_date:
        raise HTTPException(status_code=400, detail="End date must be on or after start date")
    leave = TutorLeave(**data.model_dump())
    db.add(leave)
    db.commit()
    db.refresh(leave)
    return _enrich(leave)


@router.patch("/{leave_id}", response_model=TutorLeaveOut)
def update_leave(
    leave_id: int,
    data: TutorLeaveUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    leave = db.query(TutorLeave).filter(TutorLeave.id == leave_id).first()
    if not leave:
        raise HTTPException(status_code=404, detail="Leave not found")
    for k, v in data.model_dump(exclude_none=True).items():
        setattr(leave, k, v)
    db.commit()
    db.refresh(leave)
    return _enrich(leave)


@router.delete("/{leave_id}")
def delete_leave(
    leave_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    leave = db.query(TutorLeave).filter(TutorLeave.id == leave_id).first()
    if not leave:
        raise HTTPException(status_code=404, detail="Leave not found")
    db.delete(leave)
    db.commit()
    return {"ok": True}