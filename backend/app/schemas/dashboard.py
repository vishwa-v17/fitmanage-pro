from datetime import date
from typing import List, Optional
from decimal import Decimal
from pydantic import BaseModel

class MonthlyRevenueItem(BaseModel):
    month: str # E.g. "Jan 2026", "Feb 2026"
    amount: Decimal

class MembershipStatusCount(BaseModel):
    active: int
    expiring_soon: int
    expired: int
    no_plan: int

class RecentTransaction(BaseModel):
    id: int
    receipt_number: str
    member_id: int
    member_name: str
    amount_paid: Decimal
    payment_method: str
    payment_date: date

class RecentMember(BaseModel):
    id: int
    member_code: str
    full_name: str
    mobile_number: str
    plan_name: Optional[str] = None
    joining_date: date
    photo_url: Optional[str] = None

class DashboardSummaryResponse(BaseModel):
    total_members: int
    active_memberships: int
    expiring_soon: int
    expired_memberships: int
    outstanding_fees: Decimal
    payments_today: Decimal
    payments_this_month: Decimal
    status_distribution: MembershipStatusCount
    monthly_revenue: List[MonthlyRevenueItem]
    recent_transactions: List[RecentTransaction]
    recent_members: List[RecentMember]

