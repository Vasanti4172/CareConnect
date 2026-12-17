 
from getpass import getpass

from sqlalchemy import select

from app.db.session import SessionLocal
from app.core.security import hash_password
from app.models.user import User, UserRole


def main():
    email = input("Admin email: ").strip().lower()
    full_name = input("Admin full name: ").strip()
    password = getpass("Admin password (minimum 8 characters): ")

    if not email or not full_name:
        print("Email and full name are required.")
        return

    if len(password) < 8:
        print("Password must contain at least 8 characters.")
        return

    db = SessionLocal()

    try:
        existing_admin = db.scalar(
            select(User).where(User.role == UserRole.ADMIN)
        )

        if existing_admin:
            print("An administrator account already exists.")
            print("Only one administrator is permitted.")
            return

        existing = db.scalar(
            select(User).where(User.email == email)
        )

        if existing:
            print("This email already exists. Choose another email.")
            return

        admin = User(
            full_name=full_name,
            email=email,
            hashed_password=hash_password(password),
            role=UserRole.ADMIN,
            preferred_language="en",
            approval_status="approved",
            is_active=True,
            is_verified=True,
        )

        db.add(admin)
        db.commit()

        print("Administrator account created successfully.")
        print(f"Admin email: {email}")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    main()
