"""
Centre settings and branches.

  GET    /centre                    the active centre + its branches (any logged-in user)
  PATCH  /centre                    edit name, address, UEN, PayNow… (admin)
  POST   /centre/branches           add a branch (admin)
  PATCH  /centre/branches/{id}      rename / edit / (de)activate a branch (admin)
  GET    /centres                   all centres (super-admin)
  POST   /centres                   create a centre with its first branch and admin (super-admin)
"""
import secrets
import string
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.auth import hash_password
from backend.centre_access import add_member
from backend.database import get_db
from backend.dependencies import get_current_user, require_admin, require_superadmin
from backend.models import Branch, Centre, Class, Room, User, Membership
from backend.tenancy import current_centre, set_centre

router = APIRouter(tags=["centre"])


class BranchOut(BaseModel):
    id: int
    name: str
    address: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool
    class Config:
        from_attributes = True


class CentreOut(BaseModel):
    id: int
    name: str
    address: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    uen: Optional[str] = None
    paynow_id: Optional[str] = None
    logo_url: Optional[str] = None
    is_active: bool
    branches: List[BranchOut] = []
    class Config:
        from_attributes = True


class CentreUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    uen: Optional[str] = None
    paynow_id: Optional[str] = None
    logo_url: Optional[str] = None


class BranchIn(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None


class CentreCreate(BaseModel):
    name: str
    branch_name: str = "Main"
    admin_email: str
    admin_name: str


def _centre(db: Session, user: User) -> Centre:
    c = db.query(Centre).filter(Centre.id == user.centre_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Centre not found")
    return c


def _centre_out(db: Session, c: Centre) -> CentreOut:
    branches = db.query(Branch).order_by(Branch.id).all()          # this centre only
    return CentreOut(id=c.id, name=c.name, address=c.address, email=c.email, phone=c.phone,
                     uen=c.uen, paynow_id=c.paynow_id, logo_url=c.logo_url,
                     is_active=c.is_active, branches=[BranchOut.model_validate(b) for b in branches])


def _clean(v):
    return v.strip() if isinstance(v, str) else v


@router.get("/centre", response_model=CentreOut)
def get_centre(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return _centre_out(db, _centre(db, current_user))


@router.patch("/centre", response_model=CentreOut)
def update_centre(data: CentreUpdate, db: Session = Depends(get_db),
                  current_user: User = Depends(require_admin)):
    c = _centre(db, current_user)
    changes = {k: _clean(v) for k, v in data.model_dump(exclude_unset=True).items()}
    if "name" in changes and not changes["name"]:
        raise HTTPException(status_code=400, detail="Centre name is required")
    for k, v in changes.items():
        setattr(c, k, v or None if k != "name" else v)
    db.commit()
    return _centre_out(db, c)


@router.post("/centre/branches", response_model=BranchOut, status_code=201)
def add_branch(data: BranchIn, db: Session = Depends(get_db),
               current_user: User = Depends(require_admin)):
    if not (data.name or "").strip():
        raise HTTPException(status_code=400, detail="Branch name is required")
    if db.query(Branch).filter(Branch.name.ilike(data.name.strip())).first():
        raise HTTPException(status_code=400, detail="A branch with that name already exists")
    b = Branch(name=data.name.strip(), address=_clean(data.address) or None,
               phone=_clean(data.phone) or None, is_active=True)
    db.add(b)
    db.commit()
    db.refresh(b)
    return b


@router.patch("/centre/branches/{branch_id}", response_model=BranchOut)
def update_branch(branch_id: int, data: BranchIn, db: Session = Depends(get_db),
                  current_user: User = Depends(require_admin)):
    b = db.query(Branch).filter(Branch.id == branch_id).first()       # this centre only
    if not b:
        raise HTTPException(status_code=404, detail="Branch not found")
    if data.is_active is False and b.is_active:
        if db.query(Branch).filter(Branch.is_active == True).count() <= 1:
            raise HTTPException(status_code=400, detail="A centre needs at least one active branch")
        in_use = (db.query(Class).filter(Class.branch_id == b.id, Class.is_active == True).count()
                  + db.query(Room).filter(Room.branch_id == b.id, Room.is_active == True).count())
        if in_use:
            raise HTTPException(status_code=400,
                detail=f"{in_use} active room(s)/class(es) are in this branch. Move or close them first.")
    if data.name is not None:
        if not data.name.strip():
            raise HTTPException(status_code=400, detail="Branch name is required")
        b.name = data.name.strip()
    if data.address is not None:
        b.address = _clean(data.address) or None
    if data.phone is not None:
        b.phone = _clean(data.phone) or None
    if data.is_active is not None:
        b.is_active = data.is_active
    db.commit()
    db.refresh(b)
    return b


# ── Super-admin: all centres ──────────────────────────────

@router.get("/centres", response_model=List[CentreOut])
def list_centres(db: Session = Depends(get_db), current_user: User = Depends(require_superadmin)):
    out = []
    for c in db.query(Centre).order_by(Centre.name).all():
        branches = db.query(Branch).execution_options(all_centres=True).filter(
            Branch.centre_id == c.id).order_by(Branch.id).all()
        out.append(CentreOut(id=c.id, name=c.name, address=c.address, email=c.email,
                             phone=c.phone, uen=c.uen, paynow_id=c.paynow_id,
                             logo_url=c.logo_url, is_active=c.is_active,
                             branches=[BranchOut.model_validate(b) for b in branches]))
    return out


@router.post("/centres", status_code=201)
def create_centre(data: CentreCreate, db: Session = Depends(get_db),
                  current_user: User = Depends(require_superadmin)):
    """Creates the centre, its first branch and its first admin.
    Returns a temporary password if the admin's email is new."""
    if not data.name.strip():
        raise HTTPException(status_code=400, detail="Centre name is required")
    c = Centre(name=data.name.strip(), is_active=True)
    db.add(c)
    db.flush()
    # The new centre's own rows are written "inside" that centre (see backend/tenancy.py)
    previous = current_centre(db)
    set_centre(db, c.id)
    db.add(Branch(name=(data.branch_name or "Main").strip(), centre_id=c.id, is_active=True))

    email = data.admin_email.strip()
    user = db.query(User).filter(User.email == email).first()
    temp = None
    if not user:
        temp = "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(10))
        user = User(email=email, full_name=data.admin_name.strip(), hashed_password=hash_password(temp))
        db.add(user)
        db.flush()
    add_member(db, user, "admin", centre_id=c.id)
    db.commit()
    set_centre(db, previous)
    return {"ok": True, "centre_id": c.id, "admin_email": email,
            "temporary_password": temp,
            "note": None if temp else "Existing login added as admin; their password is unchanged."}
