from passlib.context import CryptContext
from typing import Optional
from jose import JWTError, jwt
from datetime import datetime, timedelta

from backend.config import SECRET_KEY, INVITE_SECRET
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 8   # 8 hours
INVITE_TOKEN_EXPIRE_HOURS = 48

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return None


def create_invite_token(student_id: int) -> str:
    """Creates a signed token encoding the student_id, expires in 48 hours."""
    expire = datetime.utcnow() + timedelta(hours=INVITE_TOKEN_EXPIRE_HOURS)
    data = {"student_id": student_id, "type": "parent_invite", "exp": expire}
    return jwt.encode(data, INVITE_SECRET, algorithm=ALGORITHM)


def decode_invite_token(token: str) -> Optional[dict]:
    """Decodes and validates a parent invite token."""
    try:
        payload = jwt.decode(token, INVITE_SECRET, algorithms=[ALGORITHM])
        if payload.get("type") != "parent_invite":
            return None
        return payload
    except JWTError:
        return None
