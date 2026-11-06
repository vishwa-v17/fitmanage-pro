from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models.member import Member
from backend.app.models.settings import GymSettings
from backend.app.models.admin import Admin
from backend.app.utils.security import get_current_admin
from backend.app.utils.date_utils import get_today_local
from backend.app.routers.members import enrich_member_response
from backend.app.services.reminder_service import reminder_service

router = APIRouter(prefix="/reminders", tags=["Reminders"])

@router.get("/whatsapp/{member_id}")
def get_whatsapp_reminder(
    member_id: int,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Generates an official WhatsApp click-to-chat payload with personalized text
    for membership renewal or fee payment.
    """
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    settings_obj = db.query(GymSettings).first()
    gym_name = settings_obj.gym_name if settings_obj else "Evolution Gym & Fitness"
    default_cc = settings_obj.default_country_code if settings_obj else "+91"
    template = settings_obj.whatsapp_reminder_template if settings_obj else None

    today = get_today_local()
    enriched = enrich_member_response(member, today)

    expiry_str = str(enriched["membership_expiry_date"]) if enriched["membership_expiry_date"] else "N/A"

    return reminder_service.generate_whatsapp_reminder(
        member_name=member.full_name,
        mobile_number=member.mobile_number,
        plan_name=enriched["current_plan_name"],
        expiry_date=expiry_str,
        outstanding_balance=enriched["outstanding_balance"],
        gym_name=gym_name,
        custom_template=template,
        default_country_code=default_cc
    )

@router.get("/email/{member_id}")
def get_email_reminder(
    member_id: int,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Generates a pre-filled mailto reminder link with subject and body for Gmail/email clients.
    """
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    settings_obj = db.query(GymSettings).first()
    gym_name = settings_obj.gym_name if settings_obj else "Evolution Gym & Fitness"
    gym_phone = settings_obj.contact_phone if settings_obj else "7760024061"

    today = get_today_local()
    enriched = enrich_member_response(member, today)
    expiry_str = str(enriched["membership_expiry_date"]) if enriched["membership_expiry_date"] else "N/A"

    return reminder_service.generate_email_reminder(
        member_name=member.full_name,
        email=member.email,
        plan_name=enriched["current_plan_name"],
        expiry_date=expiry_str,
        outstanding_balance=enriched["outstanding_balance"],
        gym_name=gym_name,
        gym_phone=gym_phone
    )

