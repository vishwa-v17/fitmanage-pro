from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models.settings import GymSettings
from backend.app.models.admin import Admin
from backend.app.models.audit_log import AuditLog
from backend.app.schemas.settings import (
    GymSettingsResponse, GymSettingsUpdate,
    RetentionModeUpdateRequest, RetentionModeChangeResponse
)
from backend.app.utils.security import get_current_admin

router = APIRouter(prefix="/settings", tags=["Gym Settings"])

def get_or_create_settings(db: Session) -> GymSettings:
    settings_obj = db.query(GymSettings).first()
    if not settings_obj:
        settings_obj = GymSettings(
            gym_name="Evolution Gym & Fitness",
            tagline="Unleash Your Strength",
            contact_phone="7760024061",
            contact_email="admin@evolutiongym.com",
            address="2nd Floor, Sagarnidhi Complex, Hosabettu, Kulai, Mangaluru – 575019",
            tax_id="27AAAAA0000A1Z5",
            currency_symbol="₹",
            default_country_code="+91",
            receipt_prefix="EGF-",
            receipt_footer_note="Thank you for training with Evolution Gym & Fitness! Stay consistent and achieve your fitness goals.",
            whatsapp_reminder_template="Hello {member_name}, this is a reminder from {gym_name}. Your {plan_name} membership expires on {expiry_date}. Please renew your membership to continue training. Thank you!",
            email_reminder_template="Dear {member_name},\n\nYour membership for {plan_name} at {gym_name} expires on {expiry_date}. Outstanding balance: {currency_symbol}{outstanding_amount}.\n\nPlease renew promptly to continue your fitness journey.\n\nWarm regards,\n{gym_name}",
            payment_retention_mode="CURRENT_CYCLE_ONLY"
        )
        db.add(settings_obj)
        db.commit()
        db.refresh(settings_obj)
    else:
        # Seamlessly auto-upgrade if still using initial default placeholder branding
        changed = False
        if "FitManage" in settings_obj.gym_name:
            settings_obj.gym_name = "Evolution Gym & Fitness"
            changed = True
        if settings_obj.contact_phone in ["+91 9876543210", "9876543210", ""]:
            settings_obj.contact_phone = "7760024061"
            changed = True
        if "Plot 42" in settings_obj.address or "123 Fitness" in settings_obj.address:
            settings_obj.address = "2nd Floor, Sagarnidhi Complex, Hosabettu, Kulai, Mangaluru – 575019"
            changed = True
        if settings_obj.receipt_prefix in ["FMP-", ""]:
            settings_obj.receipt_prefix = "EGF-"
            changed = True
        if "FitManage" in settings_obj.receipt_footer_note or "training with us" in settings_obj.receipt_footer_note:
            settings_obj.receipt_footer_note = "Thank you for training with Evolution Gym & Fitness! Stay consistent and achieve your fitness goals."
            changed = True
        if changed:
            db.commit()
            db.refresh(settings_obj)
    return settings_obj

@router.get("", response_model=GymSettingsResponse)
def get_gym_settings(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Retrieves current gym configuration settings and payment retention mode."""
    return get_or_create_settings(db)

@router.put("", response_model=GymSettingsResponse)
def update_gym_settings(
    update_data: GymSettingsUpdate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Updates gym branding, contact details, receipt options, and reminder templates."""
    settings_obj = get_or_create_settings(db)
    
    for field, value in update_data.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(settings_obj, field, value)
            
    settings_obj.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(settings_obj)
    return settings_obj

@router.put("/retention-mode", response_model=RetentionModeChangeResponse)
def update_payment_retention_mode(
    req: RetentionModeUpdateRequest,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Switches Payment History Retention Mode between:
    - Mode A: CURRENT_CYCLE_ONLY (Retains only current cycle settled payments upon renewal)
    - Mode B: KEEP_FULL_HISTORY (Preserves all historical payment transactions indefinitely)
    Requires explicit administrator confirmation.
    """
    if not req.confirm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit confirmation is required to change Payment History Retention Mode."
        )

    settings_obj = get_or_create_settings(db)
    previous_mode = settings_obj.payment_retention_mode
    now = datetime.now(timezone.utc)

    settings_obj.payment_retention_mode = req.mode
    settings_obj.retention_mode_updated_at = now
    settings_obj.updated_at = now

    # Record persistent audit log entry
    audit = AuditLog(
        action="RETENTION_MODE_CHANGED",
        entity_type="SETTINGS",
        entity_id=settings_obj.id,
        details=f"Payment retention mode changed from '{previous_mode}' to '{req.mode}'. Reason/Notes: {req.reason or 'None'}",
        performed_by_admin_id=current_admin.id,
        performed_by_name=current_admin.full_name,
        created_at=now
    )
    db.add(audit)
    db.commit()

    if req.mode == "CURRENT_CYCLE_ONLY":
        message = (
            "Payment Retention Mode set to Mode A (Current Cycle Only). Upon future membership renewals, "
            "previous cycle settled payment records will be permanently replaced by the new payment."
        )
    else:
        message = (
            "Payment Retention Mode set to Mode B (Keep Full History). All future renewal and payment "
            "records will be stored indefinitely without automatic deletion."
        )

    return {
        "success": True,
        "mode": req.mode,
        "message": message,
        "updated_at": now
    }
