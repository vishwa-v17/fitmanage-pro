from datetime import date, datetime
from typing import List, Optional, Dict, Any
from decimal import Decimal
from pydantic import BaseModel, ConfigDict

class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action: str
    entity_type: str
    entity_id: Optional[int] = None
    details: Optional[str] = None
    performed_by_admin_id: Optional[int] = None
    performed_by_name: Optional[str] = None
    created_at: datetime

class CollectionsSummaryResponse(BaseModel):
    today_collections: Decimal
    current_month_collections: Decimal
    total_collections: Decimal
    outstanding_total: Decimal
    active_count: int
    expiring_soon_count: int
    expired_count: int
    total_members: int
    retention_mode: str
    payment_method_breakdown: Dict[str, Decimal]
    daily_collections: List[Dict[str, Any]]

