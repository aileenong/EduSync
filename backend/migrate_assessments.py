"""
One-time database update for assessments. Safe to run more than once.

Run from the tuition_portal folder (stop the backend first):
    python -m backend.migrate_assessments

What it does:
  1. Creates the new "assessments" table (if missing).
  2. Adds results.assessment_id (if missing).
  3. Groups existing results (same class, title, date, max score) into
     assessments and marks them PUBLISHED, so parents keep seeing them.
"""
import datetime
from sqlalchemy import inspect, text

from backend.database import engine, SessionLocal
from backend import models


def main():
    # 1. table
    models.Assessment.__table__.create(bind=engine, checkfirst=True)
    print("✓ assessments table ready")

    # 2. column
    cols = [c["name"] for c in inspect(engine).get_columns("results")]
    if "assessment_id" not in cols:
        with engine.begin() as conn:
            conn.execute(text(
                "ALTER TABLE results ADD COLUMN assessment_id INTEGER "
                "REFERENCES assessments(id) ON DELETE CASCADE"
            ))
        print("✓ added results.assessment_id")
    else:
        print("✓ results.assessment_id already exists")

    # 3. backfill
    db = SessionLocal()
    try:
        loose = db.query(models.Result).filter(models.Result.assessment_id == None).all()
        groups = {}
        for r in loose:
            key = (r.class_id, (r.title or "Untitled assessment").strip(),
                   r.date or datetime.date.today(), r.max_score or 100)
            groups.setdefault(key, []).append(r)

        now = datetime.datetime.utcnow()
        for (class_id, title, date, max_score), rows in groups.items():
            a = models.Assessment(
                class_id=class_id, title=title, date=date, max_score=max_score,
                topic_id=rows[0].topic_id, is_published=True, published_at=now,
            )
            db.add(a)
            db.flush()
            for r in rows:
                r.assessment_id = a.id
        db.commit()
        print(f"✓ grouped {len(loose)} existing result(s) into {len(groups)} published assessment(s)")
    finally:
        db.close()
    print("Done. You can start the backend again.")


if __name__ == "__main__":
    main()
