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

def seed_default_plans_if_needed(db: Session):
    """Seeds standard plans if none exist."""
    count = db.query(MembershipPlan).count()
    if count == 0:
        defaults = [
            MembershipPlan(
                name="1 Month Starter",
                duration_months=1,
                duration_days=0,
                fee=Decimal("1500.00"),
                description="Access to all gym equipment, locker rooms, and general trainer guidance for 1 month.",
                is_active=True
            ),
            MembershipPlan(
                name="3 Months Quarterly",
                duration_months=3,
                duration_days=0,
                fee=Decimal("4000.00"),
                description="Quarterly transformation membership with complimentary body composition assessment.",
                is_active=True
            ),
            MembershipPlan(
                name="6 Months Half-Yearly",
                duration_months=6,
                duration_days=0,
                fee=Decimal("7500.00"),
                description="Dedicated 6-month pass including steam bath access and personalized diet consultation.",
                is_active=True
            ),
            MembershipPlan(
                name="12 Months Annual VIP",
                duration_months=12,
                duration_days=0,
                fee=Decimal("13500.00"),
                description="Best value annual pass with unlimited gym access, all amenities, and fitness tracking.",
                is_active=True
            ),
        ]
        db.add_all(defaults)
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

