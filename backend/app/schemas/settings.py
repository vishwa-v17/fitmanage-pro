from datetime import datetime
from typing import Optional, Literal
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
    email_reminder_template: str
    payment_retention_mode: str
    retention_mode_updated_at: Optional[datetime] = None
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
    email_reminder_template: Optional[str] = None

class RetentionModeUpdateRequest(BaseModel):
    mode: Literal["CURRENT_CYCLE_ONLY", "KEEP_FULL_HISTORY"]
    confirm: bool = Field(..., description="Explicit administrator acknowledgment of data deletion consequences")
    reason: Optional[str] = None

class RetentionModeChangeResponse(BaseModel):
    success: bool
    mode: str
    message: str
    updated_at: datetime
