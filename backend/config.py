"""
App settings, read from environment variables or backend/.env.

backend/.env holds the real secrets and must never be committed or shared.
See .env.example for the list of settings.
"""
import os
from pathlib import Path

_ENV_FILE = Path(__file__).resolve().parent / ".env"


def _load_env_file(path: Path) -> None:
    """Minimal .env loader (no extra dependency). Real env vars take priority."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_env_file(_ENV_FILE)


def _required(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(
            f"Missing setting {name}. Add it to backend/.env (see backend/.env.example)."
        )
    return value


DATABASE_URL  = _required("DATABASE_URL")
SECRET_KEY    = _required("SECRET_KEY")
INVITE_SECRET = _required("INVITE_SECRET")
FRONTEND_URL  = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")
