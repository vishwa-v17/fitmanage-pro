from datetime import datetime, timezone
from typing import List, Optional
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models.plan import MembershipPlan
from backend.app.models.admin import Admin
from backend.app.schemas.plan import (
    MembershipPlanCreate, MembershipPlanUpdate, MembershipPlanResponse
)
from backend.app.utils.security import get_current_admin

router = APIRouter(prefix="/plans", tags=["Membership Plans"])

OFFICIAL_PLANS = [
    {
        "name": "Monthly (Adult Men)",
        "duration_months": 1,
        "duration_days": 0,
        "fee": Decimal("900.00"),
        "description": "Monthly gym membership for Adult Men (₹900).",
        "category_tier": "ADULT_MEN"
    },
    {
        "name": "3 Months (Adult Men)",
        "duration_months": 3,
        "duration_days": 0,
        "fee": Decimal("2400.00"),
        "description": "3 Months gym membership for Adult Men (₹2,400).",
        "category_tier": "ADULT_MEN"
    },
    {
        "name": "6 Months (Adult Men)",
        "duration_months": 6,
        "duration_days": 0,
        "fee": Decimal("4500.00"),
        "description": "6 Months gym membership for Adult Men (₹4,500).",
        "category_tier": "ADULT_MEN"
    },
    {
        "name": "Yearly (Adult Men)",
        "duration_months": 12,
        "duration_days": 0,
        "fee": Decimal("8000.00"),
        "description": "Annual 12 Months gym membership for Adult Men (₹8,000).",
        "category_tier": "ADULT_MEN"
    },
    {
        "name": "Monthly (Students & Ladies)",
        "duration_months": 1,
        "duration_days": 0,
        "fee": Decimal("800.00"),
        "description": "Monthly gym membership for Students and Ladies (₹800).",
        "category_tier": "STUDENTS_AND_LADIES"
    },
    {
        "name": "3 Months (Students & Ladies)",
        "duration_months": 3,
        "duration_days": 0,
        "fee": Decimal("2200.00"),
        "description": "3 Months gym membership for Students and Ladies (₹2,200).",
        "category_tier": "STUDENTS_AND_LADIES"
    },
    {
        "name": "6 Months (Students & Ladies)",
        "duration_months": 6,
        "duration_days": 0,
        "fee": Decimal("4000.00"),
        "description": "6 Months gym membership for Students and Ladies (₹4,000).",
        "category_tier": "STUDENTS_AND_LADIES"
    },
    {
        "name": "Yearly (Students & Ladies)",
        "duration_months": 12,
        "duration_days": 0,
        "fee": Decimal("7000.00"),
        "description": "Annual 12 Months gym membership for Students and Ladies (₹7,000).",
        "category_tier": "STUDENTS_AND_LADIES"
    },
]

def get_applicable_pricing_tier(category: Optional[str], gender: Optional[str]) -> str:
    """Returns 'STUDENTS_AND_LADIES' or 'ADULT_MEN'."""
    cat = (category or "").strip().lower()
    gen = (gender or "").strip().lower()
    if gen == "female" or "lad" in cat or "women" in cat or "female" in cat:
        return "STUDENTS_AND_LADIES"
    if "student" in cat:
        return "STUDENTS_AND_LADIES"
    return "ADULT_MEN"

def validate_plan_for_member(category: Optional[str], gender: Optional[str], plan: MembershipPlan) -> None:
    """Enforces server-side that members only receive the official pricing for their category."""
    tier = get_applicable_pricing_tier(category, gender)
    plan_name = plan.name or ""
    if "Students & Ladies" in plan_name and tier != "STUDENTS_AND_LADIES":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Plan '{plan.name}' is only valid for Students and Ladies. Applicable plans for Adult Men are ₹900 (1M), ₹2,400 (3M), ₹4,500 (6M), ₹8,000 (12M)."
        )
    if "Adult Men" in plan_name and tier != "ADULT_MEN":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Plan '{plan.name}' is only valid for Adult Men. Applicable plans for Students and Ladies are ₹800 (1M), ₹2,200 (3M), ₹4,000 (6M), ₹7,000 (12M)."
        )

def seed_default_plans_if_needed(db: Session):
    """Ensures the 8 official Evolution Gym & Fitness plans exist and are active."""
    for p_def in OFFICIAL_PLANS:
        existing = db.query(MembershipPlan).filter(MembershipPlan.name == p_def["name"]).first()
        if existing:
            existing.fee = p_def["fee"]
            existing.duration_months = p_def["duration_months"]
            existing.duration_days = p_def["duration_days"]
            existing.description = p_def["description"]
            existing.is_active = True
        else:
            db.add(MembershipPlan(
                name=p_def["name"],
                duration_months=p_def["duration_months"],
                duration_days=p_def["duration_days"],
                fee=p_def["fee"],
                description=p_def["description"],
                is_active=True
            ))
    # Deactivate legacy starter plans if any exist without deleting them (to preserve historical records)
    legacy_plans = ["1 Month Starter", "3 Months Quarterly", "6 Months Half-Yearly", "12 Months Annual VIP"]
    for old_name in legacy_plans:
        old_plan = db.query(MembershipPlan).filter(MembershipPlan.name == old_name).first()
        if old_plan:
            old_plan.is_active = False
    db.commit()

@router.get("", response_model=List[MembershipPlanResponse])
def get_plans(
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Lists all membership plans."""
    seed_default_plans_if_needed(db)
    query = db.query(MembershipPlan)
    if not include_inactive:
        query = query.filter(MembershipPlan.is_active == True)
    return query.order_by(MembershipPlan.duration_months.asc()).all()

@router.post("", response_model=MembershipPlanResponse, status_code=status.HTTP_201_CREATED)
def create_plan(
    plan_in: MembershipPlanCreate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Creates a new membership plan."""
    existing = db.query(MembershipPlan).filter(MembershipPlan.name.ilike(plan_in.name.strip())).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"A membership plan named '{plan_in.name.strip()}' already exists."
        )

    plan = MembershipPlan(
        name=plan_in.name.strip(),
        duration_months=plan_in.duration_months,
        duration_days=plan_in.duration_days,
        fee=plan_in.fee,
        description=plan_in.description,
        is_active=plan_in.is_active
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan

@router.get("/{plan_id}", response_model=MembershipPlanResponse)
def get_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """Retrieves a single membership plan."""
    plan = db.query(MembershipPlan).filter(MembershipPlan.id == plan_id).first()
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan not found")
    return plan

@router.put("/{plan_id}", response_model=MembershipPlanResponse)
def update_plan(
    plan_id: int,
    plan_in: MembershipPlanUpdate,
    db: Session = Depends(get_db),
    current_admin: Admin = Depends(get_current_admin)
):
    """
    Updates a membership plan.
    Does not modify historical membership records or past payment amounts.
    """
    plan = db.query(MembershipPlan).filter(MembershipPlan.id == plan_id).first()
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan not found")

    if plan_in.name:
        existing = db.query(MembershipPlan).filter(
            MembershipPlan.name.ilike(plan_in.name.strip()),
            MembershipPlan.id != plan_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"A plan named '{plan_in.name.strip()}' already exists."
            )
        plan.name = plan_in.name.strip()

    if plan_in.duration_months is not None:
        plan.duration_months = plan_in.duration_months
    if plan_in.duration_days is not None:
        plan.duration_days = plan_in.duration_days
    if plan_in.fee is not None:
        plan.fee = plan_in.fee
    if plan_in.description is not None:
        plan.description = plan_in.description
    if plan_in.is_active is not None:
        plan.is_active = plan_in.is_active

    plan.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(plan)
    return plan

