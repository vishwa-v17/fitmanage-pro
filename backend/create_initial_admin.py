"""
Evolution Gym & Fitness Pro — Safe Initial Administrator Account Setup CLI
"""
import sys
import os
import getpass

# Add project root to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.app.database import SessionLocal
from backend.app.models.admin import Admin
from backend.app.utils.security import hash_password

def main():
    print("=" * 60)
    print("Evolution Gym & Fitness Pro — Administrator Setup Utility")
    print("=" * 60)
    
    db = SessionLocal()
    try:
        existing_count = db.query(Admin).count()
        if existing_count > 0:
            print(f"[!] Info: System already has {existing_count} admin account(s).")
            confirm = input("Create an additional administrator? (y/N): ").strip().lower()
            if confirm != "y":
                print("Cancelled.")
                return

        full_name = input("Enter Admin Full Name: ").strip()
        if not full_name:
            print("Full name is required.")
            return

        email = input("Enter Admin Email: ").strip().lower()
        if not email or "@" not in email:
            print("Valid email address is required.")
            return

        existing = db.query(Admin).filter(Admin.email == email).first()
        if existing:
            print(f"[!] Error: Account with email '{email}' already exists.")
            return

        password = getpass.getpass("Enter Strong Password (min 8 characters): ")
        if len(password) < 8:
            print("[!] Error: Password must be at least 8 characters.")
            return

        confirm_pwd = getpass.getpass("Confirm Password: ")
        if password != confirm_pwd:
            print("[!] Error: Passwords do not match.")
            return

        role = "super_admin" if existing_count == 0 else "admin"
        admin = Admin(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
            role=role,
            is_active=True
        )
        db.add(admin)
        db.commit()
        print(f"[✓] Administrator account for '{email}' created successfully with role '{role}'!")

    finally:
        db.close()

if __name__ == "__main__":
    main()

