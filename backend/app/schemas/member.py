from datetime import date, datetime
from typing import Optional, List
from decimal import Decimal
from pydantic import BaseModel, EmailStr, Field, ConfigDict

class MembershipPeriodResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    plan_id: int
    plan_name: str
    start_date: date
    expiry_date: date
    plan_fee_at_time: Decimal
    status: str
    notes: Optional[str] = None
    created_at: datetime

class MemberCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    mobile_number: str = Field(..., min_length=7, max_length=25)
    email: Optional[EmailStr] = None
    gender: str = Field("Male", description="Male, Female, Other")
    category: str = Field("Adult", description="Student, Adult, Senior, Other")
    joining_date: date
    photo_url: Optional[str] = None
    notes: Optional[str] = None
    emergency_contact: Optional[str] = None
    
    plan_id: Optional[int] = None
    plan_start_date: Optional[date] = None
    
    initial_payment_amount: Optional[Decimal] = None
    initial_payment_method: Optional[str] = "Cash"
    initial_payment_reference: Optional[str] = None

class MemberUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    mobile_number: Optional[str] = Field(None, min_length=7, max_length=25)
    email: Optional[EmailStr] = None
    gender: Optional[str] = None
    category: Optional[str] = None
    joining_date: Optional[date] = None
    photo_url: Optional[str] = None
    notes: Optional[str] = None
    emergency_contact: Optional[str] = None

class MemberRenewalRequest(BaseModel):
    plan_id: int
    start_date: Optional[date] = None
    notes: Optional[str] = None
    
    record_payment: bool = False
    amount_paid: Optional[Decimal] = None
    payment_method: Optional[str] = "Cash"
    transaction_reference: Optional[str] = None
    
    # Financial protection for Mode A (Current Cycle Only)
    carry_forward_balance: bool = False
    settle_outstanding_amount: Optional[Decimal] = None
    resolve_outstanding_confirmed: bool = False

class MemberArchiveRequest(BaseModel):
    archive_reason: str = Field(..., min_length=3, max_length=500)

class MemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    member_code: str
    full_name: str
    photo_url: Optional[str] = None
    mobile_number: str
    email: Optional[str] = None
    gender: str
    category: str
    joining_date: date
    is_archived: bool
    notes: Optional[str] = None
    
    current_plan_name: Optional[str] = None
    current_plan_id: Optional[int] = None
    membership_start_date: Optional[date] = None
    membership_expiry_date: Optional[date] = None
    days_until_expiry: Optional[int] = None
    membership_status: str
    total_paid: Decimal = Decimal("0.00")
    total_due: Decimal = Decimal("0.00")
    outstanding_balance: Decimal = Decimal("0.00")
    
    created_at: datetime
    updated_at: datetime

class MemberDetailResponse(MemberResponse):
    periods: List[MembershipPeriodResponse] = []
    payments: List[dict] = []
