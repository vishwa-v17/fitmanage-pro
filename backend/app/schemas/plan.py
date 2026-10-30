from datetime import datetime
from typing import Optional
from decimal import Decimal
from pydantic import BaseModel, Field, ConfigDict

class MembershipPlanCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    duration_months: int = Field(..., ge=0, le=120)
    duration_days: int = Field(0, ge=0, le=365)
    fee: Decimal = Field(..., ge=0)
    description: Optional[str] = None
    is_active: bool = True

class MembershipPlanUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    duration_months: Optional[int] = Field(None, ge=0, le=120)
    duration_days: Optional[int] = Field(None, ge=0, le=365)
    fee: Optional[Decimal] = Field(None, ge=0)
    description: Optional[str] = None
    is_active: Optional[bool] = None

class MembershipPlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    duration_months: int
    duration_days: int
    fee: Decimal
    description: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
