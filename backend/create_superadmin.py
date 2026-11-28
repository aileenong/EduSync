"""
Create (or promote) a super-admin — needed once on a brand-new database.

Run from the tuition_portal folder, after `alembic upgrade head`:
    python -m backend.create_superadmin

A super-admin can enter every centre as an admin, create centres and edit the menu.
"""
from getpass import getpass

from backend.auth import hash_password
from backend.centre_access import add_member
from backend.database import SessionLocal
from backend.models import Centre, User


def main():
    db = SessionLocal()
    try:
        centre = db.query(Centre).order_by(Centre.id).first()
        if not centre:
            print("No centre found. Run `alembic upgrade head` first.")
            return
        email = input("Email: ").strip()
        user = db.query(User).filter(User.email == email).first()
        if user:
            user.is_superadmin = True
            user.is_active = True
            print(f"Existing account {email} is now a super-admin.")
        else:
            name = input("Full name: ").strip()
            pw1 = getpass("Password (min 8 characters, hidden): ")
            pw2 = getpass("Repeat password: ")
            if len(pw1) < 8 or pw1 != pw2:
                print("Passwords too short or did not match. Nothing changed.")
                return
            user = User(email=email, full_name=name, hashed_password=hash_password(pw1),
                        is_superadmin=True, is_active=True)
            db.add(user)
            db.flush()
        add_member(db, user, "admin", centre_id=centre.id)
        db.commit()
        print(f"Done. {email} is a super-admin and an admin of '{centre.name}'.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
