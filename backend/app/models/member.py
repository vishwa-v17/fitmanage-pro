from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Date, Text, Boolean, DateTime
from sqlalchemy.orm import relationship
from backend.app.database import Base

class Member(Base):
    __tablename__ = "members"

    id = Column(Integer, primary_key=True, index=True)
    member_code = Column(String(50), unique=True, index=True, nullable=False)
    full_name = Column(String(150), nullable=False, index=True)
    photo_url = Column(Text, nullable=True) # Object storage key or accessible URL
    mobile_number = Column(String(25), nullable=False, index=True)
    email = Column(String(255), nullable=True)
    gender = Column(String(20), nullable=False, default="Male") # Male, Female, Other
    category = Column(String(50), nullable=False, default="Adult") # Student, Adult, Senior, Other
    joining_date = Column(Date, nullable=False)
    notes = Column(Text, nullable=True)
    emergency_contact = Column(String(100), nullable=True)
    
    # Soft deletion / Archival fields to safeguard historical data
    is_archived = Column(Boolean, default=False, nullable=False, index=True)
    archived_at = Column(DateTime(timezone=True), nullable=True)
    archive_reason = Column(Text, nullable=True)
    
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships: restricted cascade to prevent accidental deletion of historical records
    periods = relationship("MembershipPeriod", back_populates="member", order_by="desc(MembershipPeriod.expiry_date)")
    payments = relationship("Payment", back_populates="member", order_by="desc(Payment.payment_date)")

