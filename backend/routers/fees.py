from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from backend.database import get_db
from backend.models import Fee, User
from backend.schemas import FeeCreate, FeeUpdate, FeeOut
from backend.dependencies import get_current_user, require_admin

router = APIRouter(prefix="/fees", tags=["fees"])


@router.get("/", response_model=list[FeeOut])
def get_fees(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    - Admin: all fees
    - Parent: fees for their children only
    - Student: their own fees only
    - Tutor: not allowed
    """
    if current_user.role == "admin":
        return db.query(Fee).all()

    elif current_user.role == "parent":
        parent = current_user.parent_profile
        if not parent:
            return []
        student_ids = [ps.student_id for ps in parent.children]
        return db.query(Fee).filter(Fee.student_id.in_(student_ids)).all()

    elif current_user.role == "student":
        student = current_user.student_profile
        if not student:
            return []
        return db.query(Fee).filter(Fee.student_id == student.id).all()

    raise HTTPException(status_code=403, detail="Tutors cannot access fee records")


@router.post("/", response_model=FeeOut, status_code=201)
def create_fee(
    data: FeeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    fee = Fee(**data.model_dump())
    db.add(fee)
    db.commit()
    db.refresh(fee)
    return fee


@router.patch("/{fee_id}/pay", response_model=FeeOut)
def mark_fee_paid(
    fee_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    fee = db.query(Fee).filter(Fee.id == fee_id).first()
    if not fee:
        raise HTTPException(status_code=404, detail="Fee record not found")
    fee.paid = True
    fee.paid_on = datetime.utcnow()
    db.commit()
    db.refresh(fee)
    return fee


@router.delete("/{fee_id}")
def delete_fee(
    fee_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    fee = db.query(Fee).filter(Fee.id == fee_id).first()
    if not fee:
        raise HTTPException(status_code=404, detail="Fee record not found")
    db.delete(fee)
    db.commit()
    return {"ok": True}