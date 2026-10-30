from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Response
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models.admin import Admin
from backend.app.schemas.admin import (
    AdminCreate, AdminLogin, AdminResponse, AdminUpdate,
    PasswordChangeRequest, TokenResponse, InitialAdminCheckResponse
)
from backend.app.utils.security import (
    hash_password, verify_password, create_access_token, get_current_admin
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.get("/check-initial", response_model=InitialAdminCheckResponse)
def check_initial_admin(db: Session = Depends(get_db)):
    """Checks whether any admin account has been configured yet."""
    admin_count = db.query(Admin).count()
    return {"has_admin": admin_count > 0}

@router.post("/register-initial", response_model=TokenResponse)
def register_initial_admin(admin_in: AdminCreate, response: Response, db: Session = Depends(get_db)):
    """
    Sets up the initial gym administrator account.
    Fails safely if an administrator already exists to prevent unauthorized public registration.
    """
    admin_count = db.query(Admin).count()
    if admin_count > 0:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="An administrator already exists. Public registration is locked."
        )

    # Check email duplicate
    existing = db.query(Admin).filter(Admin.email == admin_in.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists."
        )

    new_admin = Admin(
        full_name=admin_in.full_name.strip(),
        email=admin_in.email.lower().strip(),
        password_hash=hash_password(admin_in.password),
        role="super_admin",
        is_active=True,
        last_login_at=datetime.now(timezone.utc)
    )
    db.add(new_admin)
    db.commit()
    db.refresh(new_admin)

    access_token = create_access_token(data={"sub": str(new_admin.id), "role": new_admin.role})

    # Set secure HttpOnly cookie
    response.set_cookie(
        key="fitmanage_token",
        value=access_token,
        httponly=True,
        max_age=86400,
        samesite="lax",
        secure=False # In development false, in HTTPS production True
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "admin": new_admin
    }

@router.post("/login", response_model=TokenResponse)
def login(login_data: AdminLogin, response: Response, db: Session = Depends(get_db)):
    """Authenticates admin and returns JWT access token."""
    admin = db.query(Admin).filter(Admin.email == login_data.email.lower().strip()).first()
    if not admin or not verify_password(login_data.password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    if not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This admin account has been deactivated. Please contact support."
        )

    admin.last_login_at = datetime.now(timezone.utc)
    db.commit()

    access_token = create_access_token(data={"sub": str(admin.id), "role": admin.role})

    response.set_cookie(
        key="fitmanage_token",
        value=access_token,
        httponly=True,
        max_age=86400,
        samesite="lax",
        secure=False
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "admin": admin
    }

@router.post("/logout")
def logout(response: Response):
    """Logs out admin by clearing session cookie."""
    response.delete_cookie(key="fitmanage_token")
    return {"message": "Logged out successfully"}

@router.get("/me", response_model=AdminResponse)
def get_current_admin_profile(current_admin: Admin = Depends(get_current_admin)):
    """Returns the authenticated admin's profile."""
    return current_admin

@router.put("/me", response_model=AdminResponse)
def update_profile(
    admin_in: AdminUpdate,
    current_admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Updates admin profile name or email."""
    if admin_in.full_name:
        current_admin.full_name = admin_in.full_name.strip()
    if admin_in.email:
        email_clean = admin_in.email.lower().strip()
        existing = db.query(Admin).filter(Admin.email == email_clean, Admin.id != current_admin.id).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This email address is already in use."
            )
        current_admin.email = email_clean

    current_admin.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_admin)
    return current_admin

@router.post("/change-password")
def change_password(
    pwd_data: PasswordChangeRequest,
    current_admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Changes password after verifying existing password."""
    if not verify_password(pwd_data.current_password, current_admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password verification failed."
        )

    current_admin.password_hash = hash_password(pwd_data.new_password)
    current_admin.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Password changed successfully."}

