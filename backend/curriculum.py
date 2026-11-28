from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from . import models, schemas, database

router = APIRouter(prefix="/curriculum", tags=["Curriculum"])

def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.post("/")
def create_curriculum(curriculum: schemas.CurriculumCreate, db: Session = Depends(get_db)):
    db_curriculum = models.Curriculum(**curriculum.dict())
    db.add(db_curriculum)
    db.commit()
    db.refresh(db_curriculum)
    return db_curriculum

@router.get("/")
def list_curriculum(db: Session = Depends(get_db)):
    return db.query(models.Curriculum).all()
