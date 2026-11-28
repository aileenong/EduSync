from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import Room
from backend.schemas import RoomCreate, RoomOut
from backend.dependencies import require_admin, get_current_user

router = APIRouter(prefix="/rooms", tags=["rooms"])

@router.get("/", response_model=list[RoomOut])
def get_rooms(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return db.query(Room).filter(Room.is_active == True).all()

@router.post("/", response_model=RoomOut, status_code=201)
def create_room(data: RoomCreate, db: Session = Depends(get_db), current_user=Depends(require_admin)):
    room = Room(**data.model_dump())
    db.add(room)
    db.commit()
    db.refresh(room)
    return room

@router.put("/{room_id}", response_model=RoomOut)
def update_room(room_id: int, data: RoomCreate, db: Session = Depends(get_db), current_user=Depends(require_admin)):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    for k, v in data.model_dump(exclude_unset=True).items():   # fields not sent are left alone
        if k == "branch_id" and v is None:
            continue
        setattr(room, k, v)
    db.commit()
    db.refresh(room)
    return room

@router.delete("/{room_id}")
def delete_room(room_id: int, db: Session = Depends(get_db), current_user=Depends(require_admin)):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    room.is_active = False
    db.commit()
    return {"ok": True}