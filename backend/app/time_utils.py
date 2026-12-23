"""Asia/Kolkata (IST) and UTC time helpers for BRIGHT."""
from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from psycopg.types.range import Range

IST = ZoneInfo("Asia/Kolkata")
UTC = timezone.utc


def now_utc() -> datetime:
    return datetime.now(UTC)


def to_ist(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt.astimezone(IST)


def to_ist_date(dt: datetime) -> date:
    return to_ist(dt).date()


def today_ist(ref_utc: datetime | None = None) -> date:
    return to_ist(ref_utc or now_utc()).date()


def ist_minutes_of_day(dt: datetime) -> int:
    local = to_ist(dt)
    return local.hour * 60 + local.minute


def ist_date_slot_to_utc(booking_date: date, slot_minutes: int) -> datetime:
    """Convert an IST calendar date + minutes from midnight into UTC datetime."""
    hours = slot_minutes // 60
    mins = slot_minutes % 60
    local_dt = datetime.combine(booking_date, time(hours % 24, mins), tzinfo=IST)
    if hours >= 24:
        local_dt = local_dt + timedelta(days=hours // 24)
    return local_dt.astimezone(UTC)


def ist_day_bounds_utc(day: date) -> tuple[datetime, datetime]:
    """Return inclusive start and exclusive end UTC datetimes for an IST day."""
    start = datetime.combine(day, time(0, 0), tzinfo=IST).astimezone(UTC)
    end = datetime.combine(day + timedelta(days=1), time(0, 0), tzinfo=IST).astimezone(UTC)
    return start, end


def ist_month_bounds_date(month_str: str) -> tuple[date, date]:
    """Parse YYYY-MM and return inclusive start date and exclusive next-month start date."""
    parts = month_str.strip().split("-")
    if len(parts) != 2:
        raise ValueError(f"Invalid month format (expected YYYY-MM): {month_str}")
    year, month = int(parts[0]), int(parts[1])
    if month < 1 or month > 12:
        raise ValueError(f"Invalid month number: {month}")
    start = date(year, month, 1)
    if month == 12:
        end = date(year + 1, 1, 1)
    else:
        end = date(year, month + 1, 1)
    return start, end


def ist_month_bounds_utc(month_str: str) -> tuple[datetime, datetime]:
    start_date, end_date = ist_month_bounds_date(month_str)
    start_utc = datetime.combine(start_date, time(0, 0), tzinfo=IST).astimezone(UTC)
    end_utc = datetime.combine(end_date, time(0, 0), tzinfo=IST).astimezone(UTC)
    return start_utc, end_utc


def make_tstzrange(start_utc: datetime, end_utc: datetime) -> Range:
    """Create a half-open [start, end) PostgreSQL tstzrange."""
    s = start_utc.astimezone(UTC) if start_utc.tzinfo else start_utc.replace(tzinfo=UTC)
    e = end_utc.astimezone(UTC) if end_utc.tzinfo else end_utc.replace(tzinfo=UTC)
    return Range(s, e, bounds="[)")


def format_slot_time(minutes: int) -> str:
    clamped = max(0, minutes)
    h24 = (clamped // 60) % 24
    m = clamped % 60
    period = "PM" if h24 >= 12 else "AM"
    h12 = h24 % 12 or 12
    return f"{h12}:{m:02d} {period}"


def normalize_phone(phone: str) -> str:
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    return digits[-10:] if len(digits) >= 10 else digits
