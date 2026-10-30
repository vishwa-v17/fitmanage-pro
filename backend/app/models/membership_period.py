from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Numeric, Date, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.database import Base

class MembershipPeriod(Base):
    """
    Maintains a complete audit history of all membership periods (initial + renewals) for each member.
    """
    __tablename__ = "membership_periods"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(Integer, ForeignKey("members.id", ondelete="RESTRICT"), nullable=False, index=True)
    plan_id = Column(Integer, ForeignKey("membership_plans.id", ondelete="RESTRICT"), nullable=False, index=True)
    
    start_date = Column(Date, nullable=False, index=True)
    expiry_date = Column(Date, nullable=False, index=True)
    plan_fee_at_time = Column(Numeric(10, 2), nullable=False)
    
    status = Column(String(30), default="ACTIVE", nullable=False) # ACTIVE, EXPIRING_SOON, EXPIRED, RENEWED
    notes = Column(Text, nullable=True)
    
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    member = relationship("Member", back_populates="periods")
    plan = relationship("MembershipPlan", back_populates="periods")
    payments = relationship("Payment", back_populates="membership_period")

