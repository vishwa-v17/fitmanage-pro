from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models.settings import GymSettings
from backend.app.models.admin import Admin
from backend.app.schemas.settings import GymSettingsResponse, GymSettingsUpdate
from backend.app.utils.security import get_current_admin

router = APIRouter(prefix="/settings", tags=["Gym Settings"])

def get_or_create_settings(db: Session) -> GymSettings:
    settings_obj = db.query(GymSettings).first()
    if not settings_obj:
        settings_obj = GymSettings(
            gym_name="FitManage Pro Gym",
            tagline="Unleash Your Strength",
            contact_phone="+91 9876543210",
            contact_email="contact@fitmanagepro.com",
            address="Plot 42, Fitness Hub, Main Boulevard",
            tax_id="27AAAAA0000A1Z5",
            currency_symbol="₹",
            default_country_code="+91",
            receipt_prefix="FMP-",
            receipt_footer_note="Thank you for training with us! Consistency is the key to progress.",
            whatsapp_reminder_template="Hello {member_name}, this is a reminder from {gym_name}. Your {plan_name} membership expires on {expiry_date}. Please renew your membership to continue training. Thank you!"
        )
        db.add(settings_obj)
        db.commit()
        db.refresh(settings_obj)
    return settings_obj

@router.get("", response_model=GymSettingsResponse)
def get_gym_settings(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Retrieves current gym configuration settings."""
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

