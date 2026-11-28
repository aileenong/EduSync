"""
Reset a user's password from the command line.

Run from the tuition_portal folder:
    python -m backend.reset_password
"""
from getpass import getpass

from backend.database import SessionLocal
from backend.models import User
from backend.auth import hash_password


def main():
    db = SessionLocal()
    try:
        users = db.query(User).order_by(User.email).all()
        if not users:
            print("No users found in the database.")
            return

        print("\nExisting accounts:")
        for u in users:
            roles = ", ".join(f"{m.role} @ {m.centre.name if m.centre else m.centre_id}"
                              for m in u.memberships) or "no centre"
            flags = (" [super-admin]" if u.is_superadmin else "") + ("" if u.is_active else "  (locked)")
            print(f"  {u.email}  - {u.full_name or ''}  ({roles}){flags}")

        email = input("\nEmail to reset (copy from the list above): ").strip()
        user = db.query(User).filter(User.email == email).first()
        if not user:
            print("No account with that email.")
            return

        pw1 = getpass("New password (typing is hidden): ")
        pw2 = getpass("Repeat new password: ")
        if not pw1 or pw1 != pw2:
            print("Passwords empty or did not match. Nothing changed.")
            return

        user.hashed_password = hash_password(pw1)
        user.is_active = True
        db.commit()
        print(f"\nDone. Log in as {user.email} with your new password.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
