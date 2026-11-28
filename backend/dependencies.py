from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import User
from backend.auth import decode_token
from backend.centre_access import role_at
from backend.tenancy import set_centre

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    """
    Resolves the logged-in user AND their active centre (from the token).
    After this runs, every query in the request is limited to that centre
    (see backend/tenancy.py), and `user.role` is their role at that centre.
    """
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    try:
        user_id = int(payload.get("sub"))  # ← sub is stored as string, cast to int
        centre_id = int(payload.get("cid"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Please log in again")

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")

    role = role_at(db, user, centre_id)
    if role is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="You no longer have access to this centre")

    set_centre(db, centre_id)
    user.role = role
    user.centre_id = centre_id
    return user


def require_roles(*roles: str):
    def checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required roles: {list(roles)}"
            )
        return current_user
    return checker


def require_superadmin(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.is_superadmin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Super-admin only")
    return current_user


# Convenience shortcuts
require_admin          = require_roles("admin")
require_admin_or_tutor = require_roles("admin", "tutor")
require_any            = require_roles("admin", "tutor", "parent", "student")
