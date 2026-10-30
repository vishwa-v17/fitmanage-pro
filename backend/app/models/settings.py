from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime
from backend.app.database import Base

class GymSettings(Base):
    __tablename__ = "gym_settings"

    id = Column(Integer, primary_key=True, index=True)
    gym_name = Column(String(150), default="FitManage Pro Gym", nullable=False)
    tagline = Column(String(255), default="Unleash Your Strength", nullable=False)
    contact_phone = Column(String(50), default="+91 9876543210", nullable=False)
    contact_email = Column(String(255), default="admin@fitmanagepro.com", nullable=False)
    address = Column(Text, default="123 Fitness Avenue, Health District", nullable=False)
    tax_id = Column(String(50), nullable=True) # E.g. GSTIN
    currency_symbol = Column(String(10), default="₹", nullable=False)
    default_country_code = Column(String(10), default="+91", nullable=False)
    receipt_prefix = Column(String(20), default="FMP-", nullable=False)
    receipt_footer_note = Column(Text, default="Thank you for training with us! Stay consistent and achieve your fitness goals.", nullable=False)
    whatsapp_reminder_template = Column(Text, default="Hello {member_name}, this is a reminder from {gym_name}. Your {plan_name} membership expires on {expiry_date}. Please renew your membership to continue training. Thank you.", nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

