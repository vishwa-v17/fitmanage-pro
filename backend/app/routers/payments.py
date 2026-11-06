from datetime import date, datetime
from typing import List, Optional
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status, Query, Response
from sqlalchemy.orm import Session
from sqlalchemy import or_
from backend.app.database import get_db
from backend.app.models.payment import Payment
from backend.app.models.member import Member
from backend.app.models.membership_period import MembershipPeriod
from backend.app.models.settings import GymSettings
from backend.app.models.admin import Admin
from backend.app.schemas.payment import (
    PaymentCreate, PaymentResponse, PaymentReceiptResponse
)
from backend.app.utils.security import get_current_admin
from backend.app.services.receipt_service import receipt_service

router = APIRouter(prefix="/payments", tags=["Payments"])

def generate_receipt_number(db: Session, prefix: str = "EGF-") -> str:
    """Generates strictly unique sequential receipt number e.g. EGF-2026-0001."""
    from backend.app.utils.date_utils import get_today_local
    year = get_today_local().year
    gym_settings = db.query(GymSettings).first()
    if gym_settings:
        gym_settings.last_receipt_sequence = (gym_settings.last_receipt_sequence or 0) + 1
        db.flush()
        seq = gym_settings.last_receipt_sequence
    else:
        seq = db.query(Payment).count() + 1

    receipt_no = f"{prefix}{year}-{seq:04d}"
    while db.query(Payment).filter(Payment.receipt_number == receipt_no).first() is not None:
        if gym_settings:
            gym_settings.last_receipt_sequence += 1
            seq = gym_settings.last_receipt_sequence
        else:
            seq += 1
        receipt_no = f"{prefix}{year}-{seq:04d}"

    return receipt_no

@router.get("", response_model=List[PaymentResponse])
def list_payments(
    search: Optional[str] = Query(None, description="Search receipt number, member name or code"),
    member_id: Optional[int] = Query(None, description="Filter by member ID"),
    payment_method: Optional[str] = Query(None, description="Filter by payment method"),
    start_date: Optional[date] = Query(None, description="From payment date"),
    end_date: Optional[date] = Query(None, description="To payment date"),
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Retrieves all payment transactions with comprehensive search and filtering."""
    query = db.query(Payment).join(Member, Payment.member_id == Member.id)

    if member_id:
        query = query.filter(Payment.member_id == member_id)

    if search:
        search_term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Payment.receipt_number.ilike(search_term),
                Payment.transaction_reference.ilike(search_term),
                Member.full_name.ilike(search_term),
                Member.member_code.ilike(search_term)
            )
        )

    if payment_method and payment_method != "ALL":
        query = query.filter(Payment.payment_method == payment_method)

    if start_date:
        query = query.filter(Payment.payment_date >= start_date)

    if end_date:
        query = query.filter(Payment.payment_date <= end_date)

    payments = query.order_by(Payment.payment_date.desc(), Payment.id.desc()).all()

    results = []
    for p in payments:
        plan_name = None
        if p.membership_period and p.membership_period.plan:
            plan_name = p.membership_period.plan.name

        results.append({
            "id": p.id,
            "receipt_number": p.receipt_number,
            "member_id": p.member_id,
            "member_name": p.member.full_name if p.member else "Unknown Member",
            "member_code": p.member.member_code if p.member else "N/A",
            "membership_period_id": p.membership_period_id,
            "plan_name": plan_name,
            "amount_paid": p.amount_paid,
            "total_due": p.total_due,
            "balance_due": p.balance_due,
            "payment_date": p.payment_date,
            "payment_method": p.payment_method,
            "transaction_reference": p.transaction_reference,
            "notes": p.notes,
            "status": p.status,
            "created_at": p.created_at,
        })

    return results

@router.post("", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
def record_payment(
    payment_in: PaymentCreate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Explicitly records an admin-confirmed payment.
    Calculates balance due and marks completed or partial.
    """
    member = db.query(Member).filter(Member.id == payment_in.member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    gym_settings = db.query(GymSettings).first()
    prefix = gym_settings.receipt_prefix if gym_settings else "EGF-"
    receipt_no = generate_receipt_number(db, prefix)

    balance = max(Decimal("0.00"), payment_in.total_due - payment_in.amount_paid)
    pay_status = "COMPLETED" if balance == Decimal("0.00") else "PARTIAL"

    payment = Payment(
        receipt_number=receipt_no,
        member_id=payment_in.member_id,
        membership_period_id=payment_in.membership_period_id,
        amount_paid=payment_in.amount_paid,
        total_due=payment_in.total_due,
        balance_due=balance,
        payment_date=payment_in.payment_date,
        payment_method=payment_in.payment_method,
        transaction_reference=payment_in.transaction_reference,
        notes=payment_in.notes,
        status=pay_status,
        created_by_admin_id=current_admin.id
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)

    plan_name = None
    if payment.membership_period and payment.membership_period.plan:
        plan_name = payment.membership_period.plan.name

    return {
        "id": payment.id,
        "receipt_number": payment.receipt_number,
        "member_id": payment.member_id,
        "member_name": member.full_name,
        "member_code": member.member_code,
        "membership_period_id": payment.membership_period_id,
        "plan_name": plan_name,
        "amount_paid": payment.amount_paid,
        "total_due": payment.total_due,
        "balance_due": payment.balance_due,
        "payment_date": payment.payment_date,
        "payment_method": payment.payment_method,
        "transaction_reference": payment.transaction_reference,
        "notes": payment.notes,
        "status": payment.status,
        "created_at": payment.created_at,
    }

@router.get("/{payment_id}/receipt")
def get_payment_receipt_data(
    payment_id: int,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Returns complete receipt dataset for printable receipt rendering."""
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment transaction not found")

    member = payment.member
    gym_settings = db.query(GymSettings).first()
    
    plan_name = None
    if payment.membership_period and payment.membership_period.plan:
        plan_name = payment.membership_period.plan.name

    return {
        "receipt_number": payment.receipt_number,
        "payment_date": str(payment.payment_date),
        "amount_paid": float(payment.amount_paid),
        "total_due": float(payment.total_due),
        "balance_due": float(payment.balance_due),
        "payment_method": payment.payment_method,
        "transaction_reference": payment.transaction_reference,
        "status": payment.status,
        "notes": payment.notes,
        "plan_name": plan_name,
        "member": {
            "id": member.id,
            "member_code": member.member_code,
            "full_name": member.full_name,
            "mobile_number": member.mobile_number,
            "email": member.email,
            "category": member.category,
        },
        "gym_settings": {
            "gym_name": gym_settings.gym_name if gym_settings else "Evolution Gym & Fitness",
            "tagline": gym_settings.tagline if gym_settings else "",
            "contact_phone": gym_settings.contact_phone if gym_settings else "7760024061",
            "contact_email": gym_settings.contact_email if gym_settings else "admin@evolutiongym.com",
            "address": gym_settings.address if gym_settings else "2nd Floor, Sagarnidhi Complex, Hosabettu, Kulai, Mangaluru – 575019",
            "tax_id": gym_settings.tax_id if gym_settings else "",
            "currency_symbol": gym_settings.currency_symbol if gym_settings else "₹",
            "receipt_footer_note": gym_settings.receipt_footer_note if gym_settings else "Thank you for training with Evolution Gym & Fitness! Stay consistent and achieve your fitness goals.",
        }
    }

@router.get("/{payment_id}/receipt/pdf")
def download_payment_receipt_pdf(
    payment_id: int,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Generates and serves a downloadable PDF receipt."""
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")

    member = payment.member
    gym_settings = db.query(GymSettings).first()

    payment_dict = {
        "receipt_number": payment.receipt_number,
        "payment_date": payment.payment_date,
        "amount_paid": payment.amount_paid,
        "total_due": payment.total_due,
        "balance_due": payment.balance_due,
        "payment_method": payment.payment_method,
        "transaction_reference": payment.transaction_reference,
        "plan_name": payment.membership_period.plan.name if payment.membership_period and payment.membership_period.plan else "Gym Membership",
    }
    member_dict = {
        "full_name": member.full_name,
        "member_code": member.member_code,
        "mobile_number": member.mobile_number,
        "email": member.email,
    }
    gym_dict = {
        "gym_name": gym_settings.gym_name if gym_settings else "Evolution Gym & Fitness",
        "tagline": gym_settings.tagline if gym_settings else "",
        "contact_phone": gym_settings.contact_phone if gym_settings else "7760024061",
        "contact_email": gym_settings.contact_email if gym_settings else "admin@evolutiongym.com",
        "address": gym_settings.address if gym_settings else "2nd Floor, Sagarnidhi Complex, Hosabettu, Kulai, Mangaluru – 575019",
        "receipt_footer_note": gym_settings.receipt_footer_note if gym_settings else "Thank you for training with Evolution Gym & Fitness! Stay consistent and achieve your fitness goals.",
    }

    pdf_bytes = receipt_service.generate_receipt_pdf(payment_dict, member_dict, gym_dict)
    filename = f"Receipt_{payment.receipt_number}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

