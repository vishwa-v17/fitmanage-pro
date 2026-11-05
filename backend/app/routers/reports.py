import io
import csv
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional
from decimal import Decimal
from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, desc

from backend.app.database import get_db
from backend.app.models.payment import Payment
from backend.app.models.member import Member
from backend.app.models.membership_period import MembershipPeriod
from backend.app.models.settings import GymSettings
from backend.app.models.admin import Admin
from backend.app.models.audit_log import AuditLog
from backend.app.schemas.report import CollectionsSummaryResponse, AuditLogResponse
from backend.app.utils.security import get_current_admin
from backend.app.utils.date_utils import get_today_local, compute_membership_status

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])

@router.get("/summary", response_model=CollectionsSummaryResponse)
def get_reports_summary(
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Calculates comprehensive collections, member statuses, and payment method statistics."""
    today = get_today_local()
    first_of_month = date(today.year, today.month, 1)

    # Collections today
    today_collections = db.query(func.coalesce(func.sum(Payment.amount_paid), Decimal("0.00"))).filter(
        Payment.payment_date == today
    ).scalar()

    # Collections this month
    month_collections = db.query(func.coalesce(func.sum(Payment.amount_paid), Decimal("0.00"))).filter(
        Payment.payment_date >= first_of_month,
        Payment.payment_date <= today
    ).scalar()

    # Total recorded collections
    total_collections = db.query(func.coalesce(func.sum(Payment.amount_paid), Decimal("0.00"))).scalar()

    # Total outstanding balances across all active non-archived members
    members = db.query(Member).filter(Member.is_archived == False).all()
    outstanding_total = Decimal("0.00")
    active_count = 0
    expiring_soon_count = 0
    expired_count = 0

    for m in members:
        # Calculate member outstanding
        m_due = sum((p.total_due for p in m.payments), Decimal("0.00"))
        m_paid = sum((p.amount_paid for p in m.payments), Decimal("0.00"))
        m_bal = max(Decimal("0.00"), m_due - m_paid)
        outstanding_total += m_bal

        # Status
        latest_period = None
        if m.periods:
            sorted_p = sorted(m.periods, key=lambda p: p.expiry_date, reverse=True)
            latest_period = sorted_p[0]

        if latest_period:
            status = compute_membership_status(latest_period.start_date, latest_period.expiry_date, today)
            if status == "ACTIVE":
                active_count += 1
            elif status == "EXPIRING_SOON":
                expiring_soon_count += 1
            elif status == "EXPIRED":
                expired_count += 1
        else:
            expired_count += 1

    # Payment method breakdown
    method_rows = db.query(
        Payment.payment_method,
        func.coalesce(func.sum(Payment.amount_paid), Decimal("0.00"))
    ).group_by(Payment.payment_method).all()
    method_breakdown = {row[0]: Decimal(row[1]) for row in method_rows}

    # Daily collections for last 30 days
    thirty_days_ago = today - timedelta(days=29)
    daily_rows = db.query(
        Payment.payment_date,
        func.coalesce(func.sum(Payment.amount_paid), Decimal("0.00")),
        func.count(Payment.id)
    ).filter(
        Payment.payment_date >= thirty_days_ago
    ).group_by(Payment.payment_date).order_by(Payment.payment_date.asc()).all()

    daily_dict = {row[0]: {"amount": float(row[1]), "count": int(row[2])} for row in daily_rows}
    daily_collections = []
    curr = thirty_days_ago
    while curr <= today:
        data = daily_dict.get(curr, {"amount": 0.0, "count": 0})
        daily_collections.append({
            "date": curr.strftime("%d %b"),
            "amount": data["amount"],
            "count": data["count"]
        })
        curr += timedelta(days=1)

    gym_settings = db.query(GymSettings).first()
    retention_mode = gym_settings.payment_retention_mode if gym_settings else "CURRENT_CYCLE_ONLY"

    return {
        "today_collections": Decimal(today_collections),
        "current_month_collections": Decimal(month_collections),
        "total_collections": Decimal(total_collections),
        "outstanding_total": Decimal(outstanding_total),
        "active_count": active_count,
        "expiring_soon_count": expiring_soon_count,
        "expired_count": expired_count,
        "total_members": len(members),
        "retention_mode": retention_mode,
        "payment_method_breakdown": method_breakdown,
        "daily_collections": daily_collections
    }

@router.get("/collections/csv")
def export_collections_csv(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    payment_method: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Exports payment transactions as a downloadable CSV spreadsheet."""
    query = db.query(Payment).join(Member, Payment.member_id == Member.id)
    if start_date:
        query = query.filter(Payment.payment_date >= start_date)
    if end_date:
        query = query.filter(Payment.payment_date <= end_date)
    if payment_method and payment_method != "ALL":
        query = query.filter(Payment.payment_method == payment_method)

    payments = query.order_by(Payment.payment_date.desc(), Payment.id.desc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Receipt Number", "Payment Date", "Member Code", "Member Name", "Mobile Number",
        "Plan", "Amount Paid (INR)", "Total Due (INR)", "Balance Due (INR)",
        "Payment Method", "Status", "Transaction Ref", "Notes"
    ])

    for p in payments:
        plan_name = p.membership_period.plan.name if p.membership_period and p.membership_period.plan else "N/A"
        writer.writerow([
            p.receipt_number,
            str(p.payment_date),
            p.member.member_code if p.member else "",
            p.member.full_name if p.member else "",
            p.member.mobile_number if p.member else "",
            plan_name,
            f"{p.amount_paid:.2f}",
            f"{p.total_due:.2f}",
            f"{p.balance_due:.2f}",
            p.payment_method,
            p.status,
            p.transaction_reference or "",
            p.notes or ""
        ])

    output.seek(0)
    filename = f"collections_report_{date.today().strftime('%Y%m%d')}.csv"
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode("utf-8-sig")),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/members/csv")
def export_members_csv(
    status_filter: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Exports member list and statuses as a downloadable CSV spreadsheet."""
    query = db.query(Member).filter(Member.is_archived == False)
    if category and category != "ALL":
        query = query.filter(Member.category == category)

    members = query.order_by(Member.id.desc()).all()
    today = get_today_local()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Member Code", "Full Name", "Mobile Number", "Email", "Gender", "Category",
        "Joining Date", "Current Plan", "Start Date", "Expiry Date", "Days Remaining",
        "Status", "Total Paid (INR)", "Outstanding Balance (INR)"
    ])

    for m in members:
        latest_period = None
        if m.periods:
            sorted_p = sorted(m.periods, key=lambda p: p.expiry_date, reverse=True)
            latest_period = sorted_p[0]

        plan_name = latest_period.plan.name if latest_period and latest_period.plan else "None"
        start_date_str = str(latest_period.start_date) if latest_period else ""
        expiry_date_str = str(latest_period.expiry_date) if latest_period else ""
        days_left = (latest_period.expiry_date - today).days if latest_period else ""
        calc_status = compute_membership_status(latest_period.start_date, latest_period.expiry_date, today) if latest_period else "NO_PLAN"

        # Financial totals
        m_due = sum((p.total_due for p in m.payments), Decimal("0.00"))
        m_paid = sum((p.amount_paid for p in m.payments), Decimal("0.00"))
        m_bal = max(Decimal("0.00"), m_due - m_paid)

        # Status filter check
        if status_filter and status_filter != "ALL":
            if status_filter == "OUTSTANDING" and m_bal == 0:
                continue
            elif status_filter in ["ACTIVE", "EXPIRING_SOON", "EXPIRED"] and calc_status != status_filter:
                continue

        writer.writerow([
            m.member_code,
            m.full_name,
            m.mobile_number,
            m.email or "",
            m.gender,
            m.category,
            str(m.joining_date),
            plan_name,
            start_date_str,
            expiry_date_str,
            str(days_left),
            calc_status,
            f"{m_paid:.2f}",
            f"{m_bal:.2f}"
        ])

    output.seek(0)
    filename = f"members_report_{date.today().strftime('%Y%m%d')}.csv"
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode("utf-8-sig")),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(
    limit: int = Query(50, ge=1, le=500),
    action: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Retrieves immutable audit logs for administrative operations, renewals, and mode changes."""
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action == action)
    return query.order_by(AuditLog.id.desc()).limit(limit).all()

