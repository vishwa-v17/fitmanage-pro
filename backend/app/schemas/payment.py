from datetime import date, datetime
from typing import Optional
from decimal import Decimal
from pydantic import BaseModel, Field, ConfigDict

class PaymentCreate(BaseModel):
    member_id: int
    membership_period_id: Optional[int] = None
    amount_paid: Decimal = Field(..., gt=0)
    total_due: Decimal = Field(..., ge=0)
    payment_date: date
    payment_method: str = Field(..., description="Cash, UPI, Bank Transfer, Card, Other")
    transaction_reference: Optional[str] = None
    notes: Optional[str] = None

class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    receipt_number: str
    member_id: int
    member_name: Optional[str] = None
    member_code: Optional[str] = None
    membership_period_id: Optional[int] = None
    plan_name: Optional[str] = None
    amount_paid: Decimal
    total_due: Decimal
    balance_due: Decimal
    payment_date: date
    payment_method: str
    transaction_reference: Optional[str] = None
    notes: Optional[str] = None
    status: str
    created_at: datetime

class PaymentReceiptResponse(BaseModel):
    payment: PaymentResponse
    member: dict
    gym_settings: dict
    period: Optional[dict] = None
