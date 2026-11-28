"""
Back up the database to tuition_portal/backups/ using PostgreSQL's pg_dump.

Run from the tuition_portal folder:
    python -m backend.backup              make a backup now
    python -m backend.backup --keep 30    keep the newest 30 (default 14)

Restore a backup (overwrites the current data):
    pg_restore --clean --if-exists -d <database> backups/<file>.dump

To run it daily on Windows, see the "Daily backup" section in README.md.
"""
import argparse
import datetime
import glob
import os
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse, unquote

from backend.config import DATABASE_URL

ROOT = Path(__file__).resolve().parent.parent
BACKUP_DIR = ROOT / "backups"


def find_pg_dump() -> str:
    exe = shutil.which("pg_dump")
    if exe:
        return exe
    # Typical Windows install locations, newest version first
    patterns = [r"C:\Program Files\PostgreSQL\*\bin\pg_dump.exe",
                r"C:\Program Files (x86)\PostgreSQL\*\bin\pg_dump.exe"]
    found = sorted((p for pat in patterns for p in glob.glob(pat)), reverse=True)
    if found:
        return found[0]
    sys.exit("Could not find pg_dump. Add PostgreSQL's bin folder to PATH, "
             "e.g. C:\\Program Files\\PostgreSQL\\16\\bin")


def main():
    ap = argparse.ArgumentParser(description="Back up the tuition portal database")
    ap.add_argument("--keep", type=int, default=14, help="how many backups to keep")
    args = ap.parse_args()

    url = urlparse(DATABASE_URL)
    if not url.scheme.startswith("postgres"):
        sys.exit("Backups only support PostgreSQL databases.")
    db_name = url.path.lstrip("/")
    env = dict(os.environ, PGPASSWORD=unquote(url.password or ""))

    BACKUP_DIR.mkdir(exist_ok=True)
    stamp = datetime.datetime.now().strftime("%Y-%m-%d_%H%M%S")
    target = BACKUP_DIR / f"{db_name}_{stamp}.dump"

    cmd = [find_pg_dump(), "--format=custom", "--no-owner", "--file", str(target),
           "--username", unquote(url.username or "postgres"),
           "--host", url.hostname or "localhost", "--port", str(url.port or 5432), db_name]
    result = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if result.returncode != 0:
        target.unlink(missing_ok=True)
        sys.exit("Backup FAILED:\n" + result.stderr.strip())

    size_kb = target.stat().st_size / 1024
    print(f"✓ Backup saved: {target}  ({size_kb:,.0f} KB)")

    old = sorted(BACKUP_DIR.glob(f"{db_name}_*.dump"), reverse=True)[args.keep:]
    for f in old:
        f.unlink()
    if old:
        print(f"  removed {len(old)} older backup(s); keeping the newest {args.keep}")


if __name__ == "__main__":
    main()
