import re
from datetime import date, datetime, timezone, timedelta
from typing import List, Optional
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from backend.app.database import get_db
from backend.app.models.member import Member
from backend.app.models.plan import MembershipPlan
from backend.app.models.membership_period import MembershipPeriod
from backend.app.models.payment import Payment
from backend.app.models.admin import Admin
from backend.app.models.settings import GymSettings
from backend.app.models.audit_log import AuditLog
from backend.app.schemas.member import (
    MemberCreate, MemberUpdate, MemberResponse, MemberDetailResponse,
    MemberArchiveRequest, MemberRenewalRequest, MembershipPeriodResponse
)
from backend.app.utils.security import get_current_admin
from backend.app.utils.date_utils import calculate_expiry_date, get_today_local, compute_membership_status
from backend.app.services.storage_service import storage_service
from backend.app.routers.plans import validate_plan_for_member

router = APIRouter(prefix="/members", tags=["Members"])

def normalize_phone_number(raw_phone: str) -> str:
    """Normalizes phone number to standard Indian format '+91 XXXXXXXXXX' preventing duplicate '+91'."""
    digits = re.sub(r"[^\d]", "", (raw_phone or "").strip())
    while digits.startswith("9191") and len(digits) >= 12:
        digits = digits[2:]
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) == 10:
        return f"+91 {digits}"
    return raw_phone.strip()

def generate_member_code(db: Session) -> str:
    """Generates unique sequential member code e.g. MEM-0001."""
    last_member = db.query(Member).order_by(Member.id.desc()).first()
    next_id = (last_member.id + 1) if last_member else 1
    return f"MEM-{next_id:04d}"

def generate_receipt_number(db: Session, prefix: str = "EGF-") -> str:
    """Generates strictly unique sequential receipt number e.g. EGF-2026-0001."""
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

def enrich_member_response(member: Member, today: date) -> dict:
    """Enriches member model with calculated live statuses and balances."""
    # Find latest membership period
    latest_period = None
    if member.periods:
        # Sort by expiry_date descending
        sorted_periods = sorted(member.periods, key=lambda p: p.expiry_date, reverse=True)
        latest_period = sorted_periods[0]

    current_plan_name = None
    current_plan_id = None
    start_date = None
    expiry_date = None
    days_left = None
    membership_status = "NO_PLAN"

    if latest_period:
        current_plan_id = latest_period.plan_id
        current_plan_name = latest_period.plan.name if latest_period.plan else "Custom Plan"
        start_date = latest_period.start_date
        expiry_date = latest_period.expiry_date
        days_left = (expiry_date - today).days
        membership_status = compute_membership_status(start_date, expiry_date, today)

    # Calculate financial totals
    total_due = sum((p.total_due for p in member.payments), Decimal("0.00"))
    total_paid = sum((p.amount_paid for p in member.payments), Decimal("0.00"))
    outstanding_balance = max(Decimal("0.00"), total_due - total_paid)

    return {
        "id": member.id,
        "member_code": member.member_code,
        "full_name": member.full_name,
        "photo_url": member.photo_url,
        "mobile_number": member.mobile_number,
        "email": member.email,
        "gender": member.gender,
        "category": member.category,
        "joining_date": member.joining_date,
        "is_archived": member.is_archived,
        "notes": member.notes,
        "current_plan_name": current_plan_name,
        "current_plan_id": current_plan_id,
        "membership_start_date": start_date,
        "membership_expiry_date": expiry_date,
        "days_until_expiry": days_left,
        "membership_status": membership_status,
        "total_paid": total_paid,
        "total_due": total_due,
        "outstanding_balance": outstanding_balance,
        "created_at": member.created_at,
        "updated_at": member.updated_at,
    }

@router.post("/upload-photo")
async def upload_member_photo(
    file: UploadFile = File(...),
    current_admin: Admin = Depends(get_current_admin)
):
    """Uploads member profile photo to persistent object storage or disk."""
    photo_url = await storage_service.upload_photo(file)
    return {"photo_url": photo_url}

@router.get("", response_model=List[MemberResponse])
def list_members(
    search: Optional[str] = Query(None, description="Search by name, member code, or phone"),
    category: Optional[str] = Query(None, description="Filter by category"),
    gender: Optional[str] = Query(None, description="Filter by gender"),
    status_filter: Optional[str] = Query(None, description="ACTIVE, EXPIRING_SOON, EXPIRED, OUTSTANDING, ALL"),
    include_archived: bool = Query(False, description="Whether to include archived members"),
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Lists members with live calculated statuses and search filters."""
    query = db.query(Member)
    
    if not include_archived:
        query = query.filter(Member.is_archived == False)

    if search:
        search_term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Member.full_name.ilike(search_term),
                Member.member_code.ilike(search_term),
                Member.mobile_number.ilike(search_term)
            )
        )

    if category and category != "ALL":
        query = query.filter(Member.category == category)

    if gender and gender != "ALL":
        query = query.filter(Member.gender == gender)

    members = query.order_by(Member.id.desc()).all()
    today = get_today_local()

    results = []
    for m in members:
        enriched = enrich_member_response(m, today)
        
        # Status filtering
        if status_filter and status_filter != "ALL":
            if status_filter == "OUTSTANDING":
                if enriched["outstanding_balance"] <= 0:
                    continue
            elif enriched["membership_status"] != status_filter:
                continue

        results.append(enriched)

    return results

@router.post("", response_model=MemberResponse, status_code=status.HTTP_201_CREATED)
def create_member(
    member_in: MemberCreate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Registers a new member.
    Optionally enrolls them in an initial membership plan and records an initial payment in an atomic transaction.
    """
    # Check phone duplicate among non-archived members
    normalized_phone = normalize_phone_number(member_in.mobile_number)
    existing = db.query(Member).filter(
        or_(
            Member.mobile_number == normalized_phone,
            Member.mobile_number == member_in.mobile_number.strip()
        ),
        Member.is_archived == False
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"An active member with mobile number {member_in.mobile_number} already exists ({existing.full_name} - {existing.member_code})."
        )

    member_code = generate_member_code(db)
    
    new_member = Member(
        member_code=member_code,
        full_name=member_in.full_name.strip(),
        mobile_number=normalized_phone,
        email=member_in.email.lower().strip() if member_in.email else None,
        gender=member_in.gender,
        category=member_in.category,
        joining_date=member_in.joining_date,
        photo_url=member_in.photo_url,
        notes=member_in.notes,
        emergency_contact=member_in.emergency_contact,
        is_archived=False
    )
    db.add(new_member)
    db.flush() # populate new_member.id

    created_period = None
    if member_in.plan_id:
        plan = db.query(MembershipPlan).filter(MembershipPlan.id == member_in.plan_id).first()
        if not plan:
            db.rollback()
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected membership plan not found")

        # Validate category-specific pricing
        validate_plan_for_member(member_in.category, member_in.gender, plan)

        start_d = member_in.plan_start_date or member_in.joining_date
        expiry_d = calculate_expiry_date(start_d, plan.duration_months, plan.duration_days)

        created_period = MembershipPeriod(
            member_id=new_member.id,
            plan_id=plan.id,
            start_date=start_d,
            expiry_date=expiry_d,
            plan_fee_at_time=plan.fee,
            status="ACTIVE",
            notes="Initial subscription upon registration"
        )
        db.add(created_period)
        db.flush()

        # Handle initial payment if provided
        if member_in.initial_payment_amount and member_in.initial_payment_amount > 0:
            gym_settings = db.query(GymSettings).first()
            prefix = gym_settings.receipt_prefix if gym_settings else "EGF-"
            receipt_no = generate_receipt_number(db, prefix)
            
            amount_paid = member_in.initial_payment_amount
            total_due = plan.fee
            balance_due = max(Decimal("0.00"), total_due - amount_paid)
            pay_status = "COMPLETED" if balance_due == 0 else "PARTIAL"

            payment = Payment(
                receipt_number=receipt_no,
                member_id=new_member.id,
                membership_period_id=created_period.id,
                amount_paid=amount_paid,
                total_due=total_due,
                balance_due=balance_due,
                payment_date=start_d,
                payment_method=member_in.initial_payment_method or "Cash",
                transaction_reference=member_in.initial_payment_reference,
                notes="Initial registration payment",
                status=pay_status,
                created_by_admin_id=current_admin.id
            )
            db.add(payment)

    db.commit()
    db.refresh(new_member)

    today = get_today_local()
    return enrich_member_response(new_member, today)

@router.get("/{member_id}", response_model=MemberDetailResponse)
def get_member_detail(
    member_id: int,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Retrieves full member profile with period renewals and payment history."""
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    today = get_today_local()
    enriched = enrich_member_response(member, today)

    periods_data = []
    for p in sorted(member.periods, key=lambda x: x.expiry_date, reverse=True):
        periods_data.append({
            "id": p.id,
            "plan_id": p.plan_id,
            "plan_name": p.plan.name if p.plan else "Custom Plan",
            "start_date": p.start_date,
            "expiry_date": p.expiry_date,
            "plan_fee_at_time": p.plan_fee_at_time,
            "status": compute_membership_status(p.start_date, p.expiry_date, today),
            "notes": p.notes,
            "created_at": p.created_at,
        })

    payments_data = []
    for pay in sorted(member.payments, key=lambda x: x.payment_date, reverse=True):
        payments_data.append({
            "id": pay.id,
            "receipt_number": pay.receipt_number,
            "amount_paid": float(pay.amount_paid),
            "total_due": float(pay.total_due),
            "balance_due": float(pay.balance_due),
            "payment_date": str(pay.payment_date),
            "payment_method": pay.payment_method,
            "transaction_reference": pay.transaction_reference,
            "status": pay.status,
            "notes": pay.notes,
            "created_at": pay.created_at.isoformat() if pay.created_at else None,
        })

    enriched["periods"] = periods_data
    enriched["payments"] = payments_data
    return enriched

@router.put("/{member_id}", response_model=MemberResponse)
def update_member(
    member_id: int,
    member_in: MemberUpdate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Updates member personal and contact information."""
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    if member_in.mobile_number:
        clean_phone = normalize_phone_number(member_in.mobile_number)
        existing = db.query(Member).filter(
            or_(
                Member.mobile_number == clean_phone,
                Member.mobile_number == member_in.mobile_number.strip()
            ),
            Member.id != member_id,
            Member.is_archived == False
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Another active member already uses mobile number {clean_phone}."
            )
        member.mobile_number = clean_phone

    if member_in.full_name is not None:
        member.full_name = member_in.full_name.strip()
    if member_in.email is not None:
        member.email = member_in.email.lower().strip() if member_in.email else None
    if member_in.gender is not None:
        member.gender = member_in.gender
    if member_in.category is not None:
        member.category = member_in.category
    if member_in.joining_date is not None:
        member.joining_date = member_in.joining_date
    if member_in.photo_url is not None:
        member.photo_url = member_in.photo_url
    if member_in.notes is not None:
        member.notes = member_in.notes
    if member_in.emergency_contact is not None:
        member.emergency_contact = member_in.emergency_contact

    member.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(member)

    today = get_today_local()
    return enrich_member_response(member, today)

@router.post("/{member_id}/renew", response_model=MemberDetailResponse)
def renew_membership(
    member_id: int,
    renewal_in: MemberRenewalRequest,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Renews a member's subscription.
    - If renewing before expiry, extends from current expiry date + 1 day.
    - If already expired, extends from user-selected start date (or today).
    - Preserves all previous membership periods and payments.
    """
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    plan = db.query(MembershipPlan).filter(MembershipPlan.id == renewal_in.plan_id).first()
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected plan not found")

    # Validate category-specific pricing
    validate_plan_for_member(member.category, member.gender, plan)

    # 1. Outstanding balance check for Mode A / Financial Protection
    unresolved_payments = db.query(Payment).filter(
        Payment.member_id == member.id,
        Payment.balance_due > Decimal("0.00")
    ).all()
    unresolved_total = sum((p.balance_due for p in unresolved_payments), Decimal("0.00"))

    if unresolved_total > Decimal("0.00") and not renewal_in.resolve_outstanding_confirmed and not renewal_in.carry_forward_balance:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Member has an outstanding balance of ₹{unresolved_total}. Please resolve or explicitly carry forward this balance before renewing."
        )

    today = get_today_local()

    # Determine start date
    start_date = renewal_in.start_date
    if not start_date:
        latest_period = None
        if member.periods:
            sorted_periods = sorted(member.periods, key=lambda p: p.expiry_date, reverse=True)
            latest_period = sorted_periods[0]

        if latest_period and latest_period.expiry_date >= today:
            # Active or expiring soon: extend seamlessly from the day after current expiry
            start_date = latest_period.expiry_date + timedelta(days=1)
        else:
            # Expired or no prior period: start from today
            start_date = today

    expiry_date = calculate_expiry_date(start_date, plan.duration_months, plan.duration_days)

    new_period = MembershipPeriod(
        member_id=member.id,
        plan_id=plan.id,
        start_date=start_date,
        expiry_date=expiry_date,
        plan_fee_at_time=plan.fee,
        status="ACTIVE",
        notes=renewal_in.notes or f"Renewed with {plan.name}"
    )
    db.add(new_period)
    db.flush()

    created_payment = None
    if renewal_in.record_payment and renewal_in.amount_paid and renewal_in.amount_paid > 0:
        gym_settings = db.query(GymSettings).first()
        prefix = gym_settings.receipt_prefix if gym_settings else "EGF-"
        receipt_no = generate_receipt_number(db, prefix)

        amount_paid = renewal_in.amount_paid
        total_due = plan.fee
        if renewal_in.carry_forward_balance and unresolved_total > 0:
            total_due += unresolved_total
            # Mark old partial payments as carried forward so they don't remain double-counted
            for up in unresolved_payments:
                up.notes = f"{up.notes or ''} [Balance carried forward to renewal #{receipt_no}]".strip()
                up.balance_due = Decimal("0.00")
                up.status = "COMPLETED"

        balance_due = max(Decimal("0.00"), total_due - amount_paid)
        pay_status = "COMPLETED" if balance_due == 0 else "PARTIAL"

        created_payment = Payment(
            receipt_number=receipt_no,
            member_id=member.id,
            membership_period_id=new_period.id,
            amount_paid=amount_paid,
            total_due=total_due,
            balance_due=balance_due,
            payment_date=today,
            payment_method=renewal_in.payment_method or "Cash",
            transaction_reference=renewal_in.transaction_reference,
            notes=f"Renewal payment for {plan.name}",
            status=pay_status,
            created_by_admin_id=current_admin.id
        )
        db.add(created_payment)
        db.flush()

    # 2. Apply Payment History Retention Mode
    gym_settings = db.query(GymSettings).first()
    retention_mode = gym_settings.payment_retention_mode if gym_settings else "CURRENT_CYCLE_ONLY"
    purged_count = 0

    if retention_mode == "CURRENT_CYCLE_ONLY" and created_payment is not None:
        # Purge only eligible SETTLED previous payments for this member (never delete unpaid balances!)
        previous_settled = db.query(Payment).filter(
            Payment.member_id == member.id,
            Payment.id != created_payment.id,
            Payment.balance_due == Decimal("0.00")
        ).all()

        for old_p in previous_settled:
            db.add(AuditLog(
                action="PAYMENT_PURGED_CYCLE",
                entity_type="PAYMENT",
                entity_id=old_p.id,
                details=f"Mode A (Current Cycle Only) purged settled payment receipt #{old_p.receipt_number} of ₹{old_p.amount_paid} upon renewal.",
                performed_by_admin_id=current_admin.id,
                performed_by_name=current_admin.full_name,
                created_at=datetime.now(timezone.utc)
            ))
            db.delete(old_p)
            purged_count += 1

    # Record renewal audit log
    db.add(AuditLog(
        action="MEMBERSHIP_RENEWED",
        entity_type="MEMBER",
        entity_id=member.id,
        details=f"Renewed with {plan.name} from {start_date} to {expiry_date}. Amount paid: ₹{renewal_in.amount_paid or 0}. Mode: {retention_mode}. Purged {purged_count} previous records.",
        performed_by_admin_id=current_admin.id,
        performed_by_name=current_admin.full_name,
        created_at=datetime.now(timezone.utc)
    ))

    db.commit()
    db.refresh(member)

    return get_member_detail(member_id, db, current_admin)

@router.delete("/{member_id}/photo", response_model=MemberResponse)
def delete_member_photo(
    member_id: int,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Removes the member's profile photo from storage and database."""
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    old_url = member.photo_url
    if old_url:
        storage_service.delete_photo(old_url)
        member.photo_url = None
        db.add(AuditLog(
            action="MEMBER_PHOTO_REMOVED",
            entity_type="MEMBER",
            entity_id=member.id,
            details=f"Profile photo removed for member {member.full_name} ({member.member_code}).",
            performed_by_admin_id=current_admin.id,
            performed_by_name=current_admin.full_name,
            created_at=datetime.now(timezone.utc)
        ))
        db.commit()
        db.refresh(member)

    today = get_today_local()
    return enrich_member_response(member, today)

@router.post("/{member_id}/archive", response_model=MemberResponse)
def archive_member(
    member_id: int,
    archive_in: MemberArchiveRequest,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Safely archives a member (soft deletion).
    Retains all associated membership periods and financial payments in the database.
    """
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    member.is_archived = True
    member.archived_at = datetime.now(timezone.utc)
    member.archive_reason = archive_in.archive_reason.strip()

    db.add(AuditLog(
        action="MEMBER_ARCHIVED",
        entity_type="MEMBER",
        entity_id=member.id,
        details=f"Member {member.full_name} ({member.member_code}) archived. Reason: {member.archive_reason}",
        performed_by_admin_id=current_admin.id,
        performed_by_name=current_admin.full_name,
        created_at=datetime.now(timezone.utc)
    ))

    db.commit()
    db.refresh(member)

    today = get_today_local()
    return enrich_member_response(member, today)

@router.post("/{member_id}/unarchive", response_model=MemberResponse)
def unarchive_member(
    member_id: int,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Restores an archived member to active status."""
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    member.is_archived = False
    member.archived_at = None
    member.archive_reason = None

    db.add(AuditLog(
        action="MEMBER_UNARCHIVED",
        entity_type="MEMBER",
        entity_id=member.id,
        details=f"Member {member.full_name} ({member.member_code}) restored to active status.",
        performed_by_admin_id=current_admin.id,
        performed_by_name=current_admin.full_name,
        created_at=datetime.now(timezone.utc)
    ))

    db.commit()
    db.refresh(member)

    today = get_today_local()
    return enrich_member_response(member, today)

