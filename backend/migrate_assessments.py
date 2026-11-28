"""
Superseded. Database changes are now handled by Alembic migrations.

Run from the tuition_portal folder instead:
    python -m backend.backup
    alembic upgrade head
(The assessments changes are included in those migrations.)
"""
if __name__ == "__main__":
    print(__doc__)
