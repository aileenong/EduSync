"""
Who can use which centre, and in what role.

A login (User) can belong to several centres through Membership rows, each with
its own role. Super-admins can enter any active centre as an admin.
All functions here work WITHOUT a centre set on the session (they run during login).
"""
from typing import List, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from backend.auth import create_access_token
from backend.models import Centre, Membership, User
from backend.schemas import CentreChoice, TokenResponse


def _all(db: Session, query):
    return query.execution_options(all_centres=True)


def available_centres(db: Session, user: User) -> List[CentreChoice]:
    """Centres this user may enter, with their role at each (sorted by name)."""
    rows = _all(db, db.query(Membership, Centre)
                .join(Centre, Centre.id == Membership.centre_id)
                .filter(Membership.user_id == user.id, Membership.is_active == True,
                        Centre.is_active == True)).all()
    out = {c.id: CentreChoice(id=c.id, name=c.name, role=m.role) for m, c in rows}
    if user.is_superadmin:
        for c in db.query(Centre).filter(Centre.is_active == True).all():
            out.setdefault(c.id, CentreChoice(id=c.id, name=c.name, role="admin"))
    return sorted(out.values(), key=lambda c: c.name.lower())


def role_at(db: Session, user: User, centre_id: int) -> Optional[str]:
    for c in available_centres(db, user):
        if c.id == centre_id:
            return c.role
    return None


def token_response(db: Session, user: User, centre_id: Optional[int] = None) -> TokenResponse:
    """Pick a centre (the requested one, else the first available) and issue a token for it."""
    choices = available_centres(db, user)
    if not choices:
        raise HTTPException(status_code=403,
                            detail="Your account isn't active at any centre. Please contact the centre.")
    chosen = next((c for c in choices if c.id == centre_id), None) if centre_id else choices[0]
    if chosen is None:
        raise HTTPException(status_code=403, detail="You don't have access to that centre")
    token = create_access_token({"sub": str(user.id), "cid": chosen.id})
    return TokenResponse(
        access_token=token, role=chosen.role, full_name=user.full_name or "",
        centre_id=chosen.id, centre_name=chosen.name, centres=choices,
        is_superadmin=bool(user.is_superadmin),
    )


def add_member(db: Session, user: User, role: str, centre_id: Optional[int] = None) -> Membership:
    """Give `user` a role at a centre (the session's active centre by default).
    If they already belong to it, the existing membership is reactivated and returned."""
    cid = centre_id or db.info.get("centre_id")
    m = _all(db, db.query(Membership)).filter(
        Membership.user_id == user.id, Membership.centre_id == cid).first() if user.id else None
    if m:
        m.is_active = True
        return m
    m = Membership(user=user, role=role, centre_id=cid, is_active=True)
    db.add(m)
    return m


def membership_here(db: Session, user_id: int) -> Optional[Membership]:
    """The membership of `user_id` at the session's active centre (scoped automatically)."""
    return db.query(Membership).filter(Membership.user_id == user_id).first()
