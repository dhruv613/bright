"""Worker eligibility, advisory capacity locking, and feasible slot allocation."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta

from sqlalchemy import select, text
from sqlalchemy.orm import Session, selectinload

from app.db import db_now
from app.models import (
    Booking,
    CompanySettings,
    ServiceArea,
    StaffAccount,
    WashPackage,
    Worker,
    WorkerLeave,
    WorkerReservation,
    WorkerServiceArea,
)
from app.time_utils import format_slot_time, ist_date_slot_to_utc, ist_minutes_of_day, to_ist_date


@dataclass
class EligibilityResult:
    eligible: bool
    code: str
    reason: str


@dataclass
class DemandItem:
    key: str
    service_area_id: str
    start_min: int
    end_min: int  # includes travel buffer
    start_utc: datetime
    buffered_end_utc: datetime


def acquire_capacity_lock(db: Session, booking_date: date) -> None:
    """Serialize capacity checks across overlapping zones for a date inside the tx."""
    lock_key = f"bright_cap_{booking_date.isoformat()}"
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:k))"), {"k": lock_key})


def get_company_settings(db: Session) -> CompanySettings:
    settings = db.execute(select(CompanySettings).where(CompanySettings.id == 1)).scalar_one_or_none()
    if settings is None:
        settings = CompanySettings(id=1)
        db.add(settings)
        db.flush()
    return settings


def check_worker_eligibility(
    db: Session,
    worker: Worker,
    booking_date: date,
    slot_minutes: int,
    duration_minutes: int,
    buffer_minutes: int,
    service_area_id: str,
    ignore_booking_id: str | None = None,
) -> EligibilityResult:
    """Authoritative server-side worker eligibility check.

    Pending invitations DO NOT reserve a worker and never cause OVERLAP.
    """
    account = db.execute(select(StaffAccount).where(StaffAccount.id == worker.account_id)).scalar_one_or_none()
    if not worker.active or (account is not None and not account.active):
        return EligibilityResult(False, "INACTIVE", "Worker account is deactivated")

    leave = db.execute(
        select(WorkerLeave).where(
            WorkerLeave.worker_id == worker.id,
            WorkerLeave.start_date <= booking_date,
            WorkerLeave.end_date >= booking_date,
        )
    ).scalars().first()
    if leave:
        return EligibilityResult(False, "ON_LEAVE", f"On leave ({leave.reason})")

    area_link = db.execute(
        select(WorkerServiceArea).where(
            WorkerServiceArea.worker_id == worker.id,
            WorkerServiceArea.service_area_id == service_area_id,
        )
    ).scalar_one_or_none()
    if area_link is None:
        area = db.execute(select(ServiceArea).where(ServiceArea.id == service_area_id)).scalar_one_or_none()
        area_name = area.name if area else service_area_id
        return EligibilityResult(False, "OUTSIDE_AREA", f"Not mapped to {area_name}")

    buffered_end_min = slot_minutes + duration_minutes + buffer_minutes
    if slot_minutes < worker.shift_start_minutes or buffered_end_min > worker.shift_end_minutes:
        return EligibilityResult(
            False,
            "OUTSIDE_SHIFT",
            f"Outside shift ({format_slot_time(worker.shift_start_minutes)}–{format_slot_time(worker.shift_end_minutes)})",
        )

    start_utc = ist_date_slot_to_utc(booking_date, slot_minutes)
    buffered_end_utc = start_utc + timedelta(minutes=duration_minutes + buffer_minutes)

    query = select(WorkerReservation).where(
        WorkerReservation.worker_id == worker.id,
        WorkerReservation.active.is_(True),
        WorkerReservation.reserved_range.op("&&")(
            text("tstzrange(:s, :e, '[)')").bindparams(s=start_utc, e=buffered_end_utc)
        ),
    )
    if ignore_booking_id:
        query = query.where(WorkerReservation.booking_id != ignore_booking_id)

    conflict = db.execute(query).scalars().first()
    if conflict:
        return EligibilityResult(
            False,
            "OVERLAP",
            f"Reserved on {conflict.booking_id} (incl. travel buffer)",
        )

    return EligibilityResult(True, "OK", "Available for this slot")


def _load_active_workers_and_state(db: Session, booking_date: date):
    workers = (
        db.execute(
            select(Worker)
            .join(StaffAccount, Worker.account_id == StaffAccount.id)
            .options(selectinload(Worker.area_links), selectinload(Worker.leaves))
            .where(Worker.active.is_(True), StaffAccount.active.is_(True))
        )
        .scalars()
        .all()
    )
    available_workers = []
    for w in workers:
        on_leave = any(lv.start_date <= booking_date <= lv.end_date for lv in w.leaves)
        if on_leave:
            continue
        area_ids = {lnk.service_area_id for lnk in w.area_links}
        if not area_ids:
            continue
        available_workers.append((w, area_ids))
    return available_workers


def _intervals_overlap(a_start: datetime, a_end: datetime, b_start: datetime, b_end: datetime) -> bool:
    return a_start < b_end and b_start < a_end


def check_feasible_capacity(
    db: Session,
    booking_date: date,
    candidate: DemandItem | None = None,
    exclude_booking_id: str | None = None,
) -> bool:
    """Test whether all unassigned/open bookings (plus candidate) fit feasibly across shifts.

    Pending dispatch invitations count ONCE as a booking demand, never multiplying capacity loss.
    """
    workers_state = _load_active_workers_and_state(db, booking_date)
    if not workers_state:
        return False if candidate is not None else True

    # Existing active reservations per worker overlapping booking_date
    reservations = db.execute(
        select(WorkerReservation)
        .join(Booking, WorkerReservation.booking_id == Booking.id)
        .where(
            WorkerReservation.active.is_(True),
            Booking.booking_date == booking_date,
        )
    ).scalars().all()

    worker_busy: dict[str, list[tuple[datetime, datetime]]] = {w.id: [] for w, _ in workers_state}
    for res in reservations:
        if exclude_booking_id and res.booking_id == exclude_booking_id:
            continue
        if res.worker_id in worker_busy and res.reserved_range is not None:
            lower = res.reserved_range.lower
            upper = res.reserved_range.upper
            if lower is not None and upper is not None:
                worker_busy[res.worker_id].append((lower, upper))

    # Open unassigned demands (REQUESTED + OFFERED without confirmed reservation)
    open_bookings = (
        db.execute(
            select(Booking).where(
                Booking.booking_date == booking_date,
                Booking.status.in_(("REQUESTED", "OFFERED")),
            )
        )
        .scalars()
        .all()
    )

    demands: list[DemandItem] = []
    for b in open_bookings:
        if exclude_booking_id and b.id == exclude_booking_id:
            continue
        demands.append(
            DemandItem(
                key=b.id,
                service_area_id=b.service_area_id,
                start_min=b.slot_minutes,
                end_min=b.slot_minutes + b.duration_minutes + b.travel_buffer_minutes,
                start_utc=b.scheduled_start_utc,
                buffered_end_utc=b.buffered_end_utc,
            )
        )

    if candidate is not None:
        demands.append(candidate)

    if not demands:
        return True

    # Precompute eligible worker IDs per demand (MRV ordering speeds up search)
    worker_map = {w.id: (w, area_ids) for w, area_ids in workers_state}
    eligible_for: list[tuple[DemandItem, list[str]]] = []
    for d in demands:
        elig = []
        for wid, (w, area_ids) in worker_map.items():
            if d.service_area_id not in area_ids:
                continue
            if d.start_min < w.shift_start_minutes or d.end_min > w.shift_end_minutes:
                continue
            if any(_intervals_overlap(d.start_utc, d.buffered_end_utc, s, e) for s, e in worker_busy[wid]):
                continue
            elig.append(wid)
        if not elig:
            return False
        eligible_for.append((d, elig))

    # Sort most constrained demands first, then by start time
    eligible_for.sort(key=lambda pair: (len(pair[1]), pair[0].start_utc))

    assigned_intervals: dict[str, list[tuple[datetime, datetime]]] = {wid: list(busy) for wid, busy in worker_busy.items()}
    steps = [0]
    max_steps = 5000

    def backtrack(idx: int) -> bool:
        if idx == len(eligible_for):
            return True
        steps[0] += 1
        if steps[0] > max_steps:
            return False
        demand, candidates = eligible_for[idx]
        for wid in candidates:
            busy_list = assigned_intervals[wid]
            if any(_intervals_overlap(demand.start_utc, demand.buffered_end_utc, s, e) for s, e in busy_list):
                continue
            busy_list.append((demand.start_utc, demand.buffered_end_utc))
            if backtrack(idx + 1):
                return True
            busy_list.pop()
        return False

    return backtrack(0)


def compute_available_slots(
    db: Session,
    booking_date: date,
    package: WashPackage,
    service_area: ServiceArea,
    exclude_booking_id: str | None = None,
) -> list[dict]:
    """Compute bookable IST start slots for a date/package/area."""
    settings = get_company_settings(db)
    now = db_now(db)
    current_ist_date = to_ist_date(now)
    max_date = current_ist_date + timedelta(days=settings.max_advance_days)

    if booking_date < current_ist_date or booking_date > max_date:
        return []

    buffer_minutes = max(settings.travel_buffer_minutes, service_area.travel_buffer_minutes)
    notice_cutoff_utc = now + timedelta(minutes=settings.advance_notice_minutes)

    slots: list[dict] = []
    start_min = settings.operating_start_minutes
    end_min = settings.operating_end_minutes
    inc = max(15, settings.slot_increment_minutes)

    curr = start_min
    while curr + package.duration_minutes + buffer_minutes <= end_min:
        start_utc = ist_date_slot_to_utc(booking_date, curr)
        buffered_end_utc = start_utc + timedelta(minutes=package.duration_minutes + buffer_minutes)
        available = True
        reason: str | None = None

        if start_utc < notice_cutoff_utc:
            available = False
            reason = "PAST_OR_NOTICE"
        else:
            cand = DemandItem(
                key="__candidate__",
                service_area_id=service_area.id,
                start_min=curr,
                end_min=curr + package.duration_minutes + buffer_minutes,
                start_utc=start_utc,
                buffered_end_utc=buffered_end_utc,
            )
            if not check_feasible_capacity(db, booking_date, candidate=cand, exclude_booking_id=exclude_booking_id):
                available = False
                reason = "FULL"

        slots.append(
            {
                "slotMinutes": curr,
                "label": format_slot_time(curr),
                "startUtc": start_utc.isoformat(),
                "endUtc": (start_utc + timedelta(minutes=package.duration_minutes)).isoformat(),
                "durationMinutes": package.duration_minutes,
                "travelBufferMinutes": buffer_minutes,
                "available": available,
                "reason": reason,
            }
        )
        curr += inc

    return slots


def find_alternative_slots(
    db: Session,
    booking_date: date,
    package: WashPackage,
    service_area: ServiceArea,
    preferred_slot_minutes: int,
    limit: int = 4,
) -> list[dict]:
    all_slots = compute_available_slots(db, booking_date, package, service_area)
    available = [s for s in all_slots if s["available"]]
    available.sort(key=lambda s: abs(s["slotMinutes"] - preferred_slot_minutes))
    return available[:limit]


def get_eligibility_preview(db: Session, booking: Booking) -> list[dict]:
    """Return every worker with authoritative eligibility reason for Admin dispatch preview."""
    workers = db.execute(select(Worker).order_by(Worker.name)).scalars().all()
    results = []
    for w in workers:
        res = check_worker_eligibility(
            db,
            worker=w,
            booking_date=booking.booking_date,
            slot_minutes=booking.slot_minutes,
            duration_minutes=booking.duration_minutes,
            buffer_minutes=booking.travel_buffer_minutes,
            service_area_id=booking.service_area_id,
            ignore_booking_id=booking.id,
        )
        results.append(
            {
                "workerId": w.id,
                "name": w.name,
                "avatarInitials": w.avatar_initials,
                "avatarColor": w.avatar_color,
                "shiftStartMinutes": w.shift_start_minutes,
                "shiftEndMinutes": w.shift_end_minutes,
                "active": w.active,
                "eligible": res.eligible,
                "code": res.code,
                "reason": res.reason,
            }
        )
    return results
