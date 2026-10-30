from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict

class GymSettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    gym_name: str
    tagline: str
    contact_phone: str
    contact_email: str
    address: str
    tax_id: Optional[str] = None
    currency_symbol: str
    default_country_code: str
    receipt_prefix: str
    receipt_footer_note: str
    whatsapp_reminder_template: str
    updated_at: datetime

class GymSettingsUpdate(BaseModel):
    gym_name: Optional[str] = Field(None, min_length=1, max_length=150)
    tagline: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    address: Optional[str] = None
    tax_id: Optional[str] = None
    currency_symbol: Optional[str] = None
    default_country_code: Optional[str] = None
    receipt_prefix: Optional[str] = None
    receipt_footer_note: Optional[str] = None
    whatsapp_reminder_template: Optional[str] = None
