from datetime import date, datetime, timedelta, timezone
import zoneinfo
from dateutil.relativedelta import relativedelta
from backend.app.config import settings

def get_tz():
    try:
        return zoneinfo.ZoneInfo(settings.TIMEZONE)
    except Exception:
        return timezone.utc

def get_today_local() -> date:
    """Returns today's date in the configured gym timezone (Asia/Kolkata)."""
    tz = get_tz()
    return datetime.now(tz).date()

def get_now_utc() -> datetime:
    """Returns current UTC timestamp."""
    return datetime.now(timezone.utc)

def calculate_expiry_date(start_date: date, duration_months: int, duration_days: int = 0) -> date:
    """
    Calculates the membership expiry date using accurate calendar-month arithmetic.
    Handles month-end dates and leap years correctly.
    E.g. If duration_months = 1, start_date = 2026-01-01, end_date = 2026-01-31.
    If duration_months = 1, start_date = 2026-01-31, end_date = 2026-02-28.
    """
    target_date = start_date + relativedelta(months=duration_months, days=duration_days)
    if duration_months > 0 or duration_days > 0:
        return target_date - timedelta(days=1)
    return target_date

def compute_membership_status(start_date: date, expiry_date: date, today: date = None) -> str:
    """
    Calculates member status based on current date:
    - 'ACTIVE'
    - 'EXPIRING_SOON' (within 7 days)
    - 'EXPIRED'
    - 'UPCOMING'
    """
    if today is None:
        today = get_today_local()
        
    if today < start_date:
        return "UPCOMING"
    elif today > expiry_date:
        return "EXPIRED"
    elif today <= expiry_date <= today + timedelta(days=7):
        return "EXPIRING_SOON"
    else:
        return "ACTIVE"
