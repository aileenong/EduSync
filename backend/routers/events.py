from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session
from typing import List
import datetime
from backend.database import get_db
from backend.models import Event, User
from backend.schemas import EventCreate, EventUpdate, EventOut
from backend.dependencies import get_current_user, require_admin

router = APIRouter(prefix="/events", tags=["events"])


@router.get("/", response_model=List[EventOut])
def get_events(
    upcoming_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    q = db.query(Event).filter(Event.is_active == True)
    if upcoming_only:
        today = datetime.date.today()
        # Include if end_date >= today, OR no end_date and start_date >= today
        q = q.filter(
            or_(
                Event.end_date >= today,
                (Event.end_date == None) & (Event.start_date >= today)
            )
        )
    return q.order_by(Event.start_date.asc()).all()


@router.post("/", response_model=EventOut, status_code=201)
def create_event(
    data: EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    event = Event(
        title=data.title,
        event_type=data.event_type,
        start_date=data.start_date,
        end_date=data.end_date,
        description=data.description,
        is_active=True,
        created_at=datetime.datetime.utcnow(),
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.patch("/{event_id}", response_model=EventOut)
def update_event(
    event_id: int,
    data: EventUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    for k, v in data.model_dump(exclude_none=True).items():
        setattr(event, k, v)
    db.commit()
    db.refresh(event)
    return event


@router.delete("/{event_id}")
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    event.is_active = False
    db.commit()
    return {"ok": True}