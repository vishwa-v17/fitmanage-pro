from datetime import date, datetime, timedelta
from typing import List, Dict, Any
from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from backend.app.database import get_db
from backend.app.models.member import Member
from backend.app.models.payment import Payment
from backend.app.models.membership_period import MembershipPeriod
from backend.app.models.admin import Admin
from backend.app.schemas.dashboard import DashboardSummaryResponse
from backend.app.utils.security import get_current_admin
from backend.app.utils.date_utils import get_today_local, compute_membership_status
from backend.app.routers.members import enrich_member_response

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Returns real-time database-driven metrics, revenue charts, status breakdown,
    and recent activity.
    """
    today = get_today_local()
    month_start = today.replace(day=1)

    # All non-archived members
    members = db.query(Member).filter(Member.is_archived == False).all()
    total_members = len(members)

    active_count = 0
    expiring_soon_count = 0
    expired_count = 0
    no_plan_count = 0
    total_outstanding = Decimal("0.00")

    for m in members:
        enriched = enrich_member_response(m, today)
        status = enriched["membership_status"]
        if status == "ACTIVE":
            active_count += 1
        elif status == "EXPIRING_SOON":
            expiring_soon_count += 1
        elif status == "EXPIRED":
            expired_count += 1
        else:
            no_plan_count += 1

        total_outstanding += enriched["outstanding_balance"]

    # Payments collected today
    payments_today_sum = db.query(func.coalesce(func.sum(Payment.amount_paid), 0)).filter(
        Payment.payment_date == today
    ).scalar()
    payments_today = Decimal(str(payments_today_sum))

    # Payments collected this month
    payments_month_sum = db.query(func.coalesce(func.sum(Payment.amount_paid), 0)).filter(
        Payment.payment_date >= month_start,
        Payment.payment_date <= today
    ).scalar()
    payments_this_month = Decimal(str(payments_month_sum))

    # Monthly revenue for past 6 months
    monthly_revenue = []
    for i in range(5, -1, -1):
        # Calculate target month
        year = today.year
        month = today.month - i
        while month <= 0:
            month += 12
            year -= 1
        
        m_start = date(year, month, 1)
        # End of month: start of next month - 1 day
        if month == 12:
            m_end = date(year + 1, 1, 1) - timedelta(days=1)
        else:
            m_end = date(year, month + 1, 1) - timedelta(days=1)

        m_sum = db.query(func.coalesce(func.sum(Payment.amount_paid), 0)).filter(
            Payment.payment_date >= m_start,
            Payment.payment_date <= m_end
        ).scalar()
        
        month_label = m_start.strftime("%b %Y")
        monthly_revenue.append({
            "month": month_label,
            "amount": Decimal(str(m_sum))
        })

    # Recent transactions
    recent_payments = db.query(Payment).join(Member).order_by(
        Payment.payment_date.desc(), Payment.id.desc()
    ).limit(5).all()
    
    recent_txs = []
    for rp in recent_payments:
        recent_txs.append({
            "id": rp.id,
            "receipt_number": rp.receipt_number,
            "member_id": rp.member_id,
            "member_name": rp.member.full_name if rp.member else "Unknown",
            "amount_paid": rp.amount_paid,
            "payment_method": rp.payment_method,
            "payment_date": rp.payment_date
        })

    # Recent members
    recent_members_query = db.query(Member).filter(Member.is_archived == False).order_by(
        Member.joining_date.desc(), Member.id.desc()
    ).limit(5).all()

    recent_m_list = []
    for rm in recent_members_query:
        enriched_rm = enrich_member_response(rm, today)
        recent_m_list.append({
            "id": rm.id,
            "member_code": rm.member_code,
            "full_name": rm.full_name,
            "mobile_number": rm.mobile_number,
            "plan_name": enriched_rm["current_plan_name"],
            "joining_date": rm.joining_date,
            "photo_url": rm.photo_url
        })

    return {
        "total_members": total_members,
        "active_memberships": active_count,
        "expiring_soon": expiring_soon_count,
        "expired_memberships": expired_count,
        "outstanding_fees": total_outstanding,
        "payments_today": payments_today,
        "payments_this_month": payments_this_month,
        "status_distribution": {
            "active": active_count,
            "expiring_soon": expiring_soon_count,
            "expired": expired_count,
            "no_plan": no_plan_count
        },
        "monthly_revenue": monthly_revenue,
        "recent_transactions": recent_txs,
        "recent_members": recent_m_list
    }

