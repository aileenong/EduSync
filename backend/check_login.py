"""
Diagnose a login problem. Read-only: changes nothing.

Run from the tuition_portal folder:
    python -m backend.check_login
"""
from getpass import getpass

from sqlalchemy import create_engine, inspect, text

from backend.config import DATABASE_URL


def main():
    engine = create_engine(DATABASE_URL)
    try:
        conn = engine.connect()
    except Exception as e:
        print("✗ Can't connect to the database:", str(e).splitlines()[0])
        print("  Is PostgreSQL running, and is DATABASE_URL in backend/.env correct?")
        return
    with conn:
        insp = inspect(conn)
        tables = set(insp.get_table_names())
        version = None
        if "alembic_version" in tables:
            version = conn.execute(text("SELECT version_num FROM alembic_version")).scalar()
        print(f"Database version: {version or 'not upgraded yet'}  (latest is 0002)")
        if version != "0002" or "memberships" not in tables:
            print("✗ The database upgrade hasn't been applied. With the backend stopped, run:")
            print("     alembic upgrade head")
            print("  and copy any error it prints.")
            return
        print("✓ Database is up to date")

        email = input("\nEmail you log in with: ").strip()
        row = conn.execute(text(
            "SELECT id, hashed_password, is_active, is_superadmin FROM users WHERE lower(email) = lower(:e)"),
            {"e": email}).mappings().first()
        if not row:
            print(f"✗ No account with the email {email!r}.")
            others = conn.execute(text("SELECT email FROM users ORDER BY id LIMIT 10")).scalars().all()
            print("  Accounts in the database include:", ", ".join(others))
            return
        print(f"✓ Account found (active={row['is_active']}, super-admin={row['is_superadmin']})")
        roles = conn.execute(text(
            "SELECT c.name, m.role, m.is_active FROM memberships m JOIN centres c ON c.id = m.centre_id "
            "WHERE m.user_id = :u"), {"u": row["id"]}).all()
        for name, role, active in roles:
            print(f"  - {role} at {name}{'' if active else ' (inactive)'}")
        if not roles and not row["is_superadmin"]:
            print("✗ This account has no centre, so it can't log in.")

        from backend.auth import verify_password
        pw = getpass("Password to test (hidden): ")
        if verify_password(pw, row["hashed_password"]):
            print("✓ Password is correct. If the app still refuses, restart the backend and reload the page.")
        else:
            print("✗ Password does not match. Set a new one with:  python -m backend.reset_password")


if __name__ == "__main__":
    main()
