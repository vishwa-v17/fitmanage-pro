from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Numeric, Date, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.database import Base

class Payment(Base):
    """
    Maintains an immutable record of all financial transactions and receipts.
    """
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    receipt_number = Column(String(50), unique=True, index=True, nullable=False)
    member_id = Column(Integer, ForeignKey("members.id", ondelete="RESTRICT"), nullable=False, index=True)
    membership_period_id = Column(Integer, ForeignKey("membership_periods.id", ondelete="SET NULL"), nullable=True, index=True)
    
    amount_paid = Column(Numeric(10, 2), nullable=False)
    total_due = Column(Numeric(10, 2), nullable=False)
    balance_due = Column(Numeric(10, 2), nullable=False, default=0.00)
    
    payment_date = Column(Date, nullable=False, index=True)
    payment_method = Column(String(50), nullable=False) # Cash, UPI, Bank Transfer, Card, Other
    transaction_reference = Column(String(100), nullable=True) # E.g. UPI UTR number, Check number
    notes = Column(Text, nullable=True)
    status = Column(String(30), default="COMPLETED", nullable=False) # COMPLETED, PARTIAL
    
    created_by_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    member = relationship("Member", back_populates="payments")
    membership_period = relationship("MembershipPeriod", back_populates="payments")
    created_by_admin = relationship("Admin")

