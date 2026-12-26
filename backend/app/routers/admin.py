"""Admin operations, dispatch, staff, catalog, payment confirmation, reports & CSV export (/api/admin/*)."""
from __future__ import annotations

from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select, text
from sqlalchemy.orm import Session, selectinload

from app.capacity import (
    DemandItem,
    acquire_capacity_lock,
    check_feasible_capacity,
    get_company_settings,
    get_eligibility_preview,
)
from app.db import db_now, get_db
from app.dispatch import (
    add_event,
    add_notification,
    broadcast_round,
    close_open_round_for_cancel,
    reassign_booking,
    reconcile_expired_rounds,
    release_booking_reservation,
    withdraw_round,
)
from app.email_service import send_worker_approved_email
from app.models import (
    Booking,
    BookingChecklistItem,
    BookingIssue,
    CustomerTrackingGrant,
    Notification,
    PaymentReceipt,
    PaymentReport,
    RescheduleRequest,
    ServiceArea,
    StaffAccount,
    VehicleCategory,
    WashPackage,
    Worker,
    WorkerLeave,
    WorkerServiceArea,
)
from app.reports import build_daily_report, build_monthly_report, daily_report_to_csv, monthly_report_to_csv
from app.security import (
    generate_token,
    hash_password,
    new_id,
    require_admin,
    revoke_all_sessions_for_account,
    sha256_hex,
)
from app.serializers import (
    serialize_booking_admin,
    serialize_notification,
    serialize_service_area,
    serialize_settings,
    serialize_vehicle_category,
    serialize_wash_package,
    serialize_worker_admin,
)
from app.time_utils import ist_date_slot_to_utc, normalize_phone, to_ist_date

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _load_booking_full_query():
    return select(Booking).options(
        selectinload(Booking.rounds).selectinload(
            __import__("app.models", fromlist=["DispatchRound"]).DispatchRound.invitations
        ),
        selectinload(Booking.invitations),
        selectinload(Booking.events),
        selectinload(Booking.checklist_items),
        selectinload(Booking.issues),
        selectinload(Booking.payment_reports),
        selectinload(Booking.receipt),
        selectinload(Booking.reschedule_requests),
    )


def _worker_name_map(db: Session) -> dict[str, str]:
    rows = db.execute(select(Worker.id, Worker.name)).all()
    return {r.id: r.name for r in rows}


def _area_maps(db: Session) -> tuple[dict[str, str], dict[str, str]]:
    rows = db.execute(select(ServiceArea.id, ServiceArea.name)).all()
    return {r.id: r.name for r in rows}, {r.name: r.id for r in rows}


def _serialize_one_booking(db: Session, booking_id: str) -> dict:
    b = db.execute(_load_booking_full_query().where(Booking.id == booking_id)).scalar_one()
    now = db_now(db)
    return serialize_booking_admin(b, _worker_name_map(db), now)


class ManualBookingRequest(BaseModel):
    bookingDate: date
    slotMinutes: int = Field(..., ge=0, le=1439)
    customerName: str = Field(..., min_length=2, max_length=120)
    customerPhone: str = Field(..., min_length=10, max_length=24)
    vehicleModel: str = Field(..., min_length=2, max_length=120)
    vehicleCategory: Literal["hatchback", "sedan", "suv_muv"]
    serviceId: str
    serviceAreaId: str | None = None
    locality: str | None = None
    address: str = Field(..., min_length=4, max_length=500)
    landmark: str | None = None
    accessNotes: str | None = None
    hasParkingPermission: bool = True
    hasWater: bool = True
    hasPower: bool = True
    source: Literal["WEBSITE", "PHONE_MANUAL", "WHATSAPP_ENQUIRY"] = "PHONE_MANUAL"


class BroadcastRequest(BaseModel):
    workerIds: list[str] | None = None


class WithdrawRequest(BaseModel):
    reason: str = Field(default="Withdrawn by admin", max_length=240)


class ReassignRequest(BaseModel):
    reason: str = Field(..., min_length=2, max_length=240)
    autoBroadcast: bool = False
    workerIds: list[str] | None = None


class CancelRequest(BaseModel):
    reason: str = Field(..., min_length=2, max_length=240)


class AdminRescheduleRequest(BaseModel):
    newDate: date
    newSlotMinutes: int = Field(..., ge=0, le=1439)
    reason: str = Field(..., min_length=2, max_length=240)


class ConfirmPaymentRequest(BaseModel):
    method: Literal["CASH", "UPI"]
    collectorWorkerId: str | None = None
    collectedDateIst: date | None = None
    note: str | None = Field(default=None, max_length=300)


class SaveWorkerRequest(BaseModel):
    id: str | None = None
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=6, max_length=40)
    email: str | None = None
    password: str | None = None
    roleLabel: str = "Doorstep Wash Specialist"
    avatarInitials: str = Field(default="WK", max_length=4)
    avatarColor: str = "#FFC107"
    shiftStartMinutes: int = Field(default=480, ge=0, le=1439)
    shiftEndMinutes: int = Field(default=1080, ge=1, le=1440)
    active: bool = True
    serviceAreas: list[str] = Field(default_factory=list)


class ApproveWorkerRequest(BaseModel):
    shiftStartMinutes: int | None = Field(default=None, ge=0, le=1439)
    shiftEndMinutes: int | None = Field(default=None, ge=1, le=1440)
    serviceAreas: list[str] | None = None
    roleLabel: str | None = Field(default=None, min_length=2, max_length=120)


class RejectWorkerRequest(BaseModel):
    reason: str = Field(default="Application rejected by admin", max_length=240)


class LeaveRequest(BaseModel):
    startDate: date
    endDate: date
    reason: str = Field(..., min_length=2, max_length=240)


class SavePackageRequest(BaseModel):
    id: str
    name: str = Field(..., min_length=2, max_length=120)
    description: str = ""
    inclusions: list[str] = Field(default_factory=list)
    durationMinutes: int = Field(..., ge=15, le=480)
    prices: dict[str, int]
    active: bool = True
    badge: str | None = None


class SaveVehicleCategoryRequest(BaseModel):
    key: Literal["hatchback", "sedan", "suv_muv"]
    label: str = Field(..., min_length=2, max_length=64)
    description: str = ""
    sampleModels: list[str] = Field(default_factory=list)
    active: bool = True


class SaveServiceAreaRequest(BaseModel):
    id: str
    name: str = Field(..., min_length=2, max_length=120)
    zoneLabel: str = Field(..., min_length=2, max_length=120)
    travelBufferMinutes: int = Field(default=20, ge=5, le=120)
    active: bool = True
    notes: str | None = None


class UpdateSettingsRequest(BaseModel):
    companyName: str = Field(..., min_length=2, max_length=120)
    city: str = Field(..., min_length=2, max_length=80)
    state: str = Field(..., min_length=2, max_length=80)
    phone: str = Field(..., min_length=6, max_length=40)
    whatsapp: str = Field(..., min_length=6, max_length=40)
    instagram: str = Field(..., min_length=1, max_length=80)
    email: str = Field(..., min_length=3, max_length=160)
    operatingStartMinutes: int = Field(..., ge=0, le=1439)
    operatingEndMinutes: int = Field(..., ge=1, le=1440)
    slotIncrementMinutes: int = Field(..., ge=15, le=120)
    advanceNoticeMinutes: int = Field(..., ge=0, le=1440)
    travelBufferMinutes: int = Field(..., ge=0, le=120)
    offerExpiryMinutes: int = Field(..., ge=1, le=60)
    maxAdvanceDays: int = Field(..., ge=1, le=90)
    dispatchMode: Literal["GROUP_BROADCAST", "SINGLE_TARGET"] = "GROUP_BROADCAST"


@router.get("/bookings")
def list_bookings(
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    reconcile_expired_rounds(db)
    db.commit()
    now = db_now(db)
    wnames = _worker_name_map(db)
    rows = db.execute(
        _load_booking_full_query().order_by(Booking.booking_date.desc(), Booking.slot_minutes.asc())
    ).scalars().all()
    return [serialize_booking_admin(b, wnames, now) for b in rows]


@router.post("/bookings", status_code=201)
def create_manual_booking(
    payload: ManualBookingRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    pkg = db.execute(select(WashPackage).where(WashPackage.id == payload.serviceId)).scalar_one_or_none()
    if not pkg:
        raise HTTPException(status_code=404, detail={"code": "PACKAGE_NOT_FOUND", "message": "Package not found."})
    area = None
    if payload.serviceAreaId:
        area = db.execute(select(ServiceArea).where(ServiceArea.id == payload.serviceAreaId)).scalar_one_or_none()
    elif payload.locality:
        area = db.execute(select(ServiceArea).where(ServiceArea.name == payload.locality)).scalar_one_or_none()
    if not area or not area.active:
        raise HTTPException(status_code=400, detail={"code": "OUT_OF_AREA", "message": "Select an active service area."})

    acquire_capacity_lock(db, payload.bookingDate)
    now = db_now(db)
    settings = get_company_settings(db)
    buf = max(settings.travel_buffer_minutes, area.travel_buffer_minutes)
    start_utc = ist_date_slot_to_utc(payload.bookingDate, payload.slotMinutes)
    end_utc = start_utc + timedelta(minutes=pkg.duration_minutes)
    buf_end_utc = end_utc + timedelta(minutes=buf)

    cand = DemandItem("__manual__", area.id, payload.slotMinutes, payload.slotMinutes + pkg.duration_minutes + buf, start_utc, buf_end_utc)
    if not check_feasible_capacity(db, payload.bookingDate, candidate=cand):
        raise HTTPException(status_code=409, detail={"code": "SLOT_FULL", "message": "No feasible worker capacity left for this slot."})

    ref_num = db.execute(text("SELECT nextval('booking_ref_seq')")).scalar_one()
    bid = f"BR-{ref_num}"
    access_uncertain = not (payload.hasParkingPermission and payload.hasWater and payload.hasPower)
    b = Booking(
        id=bid,
        booking_date=payload.bookingDate,
        slot_minutes=payload.slotMinutes,
        scheduled_start_utc=start_utc,
        scheduled_end_utc=end_utc,
        buffered_end_utc=buf_end_utc,
        customer_name=payload.customerName.strip(),
        customer_phone=payload.customerPhone.strip(),
        customer_phone_norm=normalize_phone(payload.customerPhone),
        vehicle_model=payload.vehicleModel.strip(),
        vehicle_category=payload.vehicleCategory,
        service_id=pkg.id,
        service_name=pkg.name,
        service_inclusions=pkg.inclusions,
        duration_minutes=pkg.duration_minutes,
        travel_buffer_minutes=buf,
        price_paise=pkg.price_for_category(payload.vehicleCategory),
        service_area_id=area.id,
        locality=area.name,
        address=payload.address.strip(),
        landmark=payload.landmark.strip() if payload.landmark else None,
        access_notes=payload.accessNotes.strip() if payload.accessNotes else None,
        has_parking_permission=payload.hasParkingPermission,
        has_water=payload.hasWater,
        has_power=payload.hasPower,
        access_uncertain=access_uncertain,
        status="REQUESTED",
        source=payload.source,
        created_at=now,
        created_date_ist=to_ist_date(now),
    )
    db.add(b)
    db.flush()
    for idx, item in enumerate(pkg.inclusions or []):
        k = item["id"] if isinstance(item, dict) else f"item_{idx}"
        lbl = item["label"] if isinstance(item, dict) else str(item)
        db.add(BookingChecklistItem(id=new_id("chk"), booking_id=b.id, item_key=str(k), label=str(lbl), sort_order=idx, completed=False))
    db.add(CustomerTrackingGrant(id=new_id("trg"), booking_id=b.id, token_digest=sha256_hex(generate_token(32)), csrf_token=generate_token(24)))
    add_event(db, b.id, "ADMIN", admin.name, f"Created manual booking ({payload.source})", new_state="REQUESTED", tone="info", created_at=now)
    db.commit()
    return _serialize_one_booking(db, b.id)


@router.get("/bookings/{booking_id}/eligibility")
def booking_eligibility(
    booking_id: str,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    reconcile_expired_rounds(db, booking_id=booking_id)
    db.commit()
    b = db.execute(select(Booking).where(Booking.id == booking_id)).scalar_one_or_none()
    if not b:
        raise HTTPException(status_code=404, detail={"code": "BOOKING_NOT_FOUND", "message": "Booking not found."})
    preview = get_eligibility_preview(db, b)
    return {
        "bookingId": b.id,
        "serviceAreaId": b.service_area_id,
        "locality": b.locality,
        "eligibleCount": sum(1 for row in preview if row["eligible"]),
        "workers": preview,
    }


@router.post("/bookings/{booking_id}/dispatch/broadcast")
def admin_broadcast_round(
    booking_id: str,
    payload: BroadcastRequest | None = None,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    broadcast_round(db, booking_id, admin, worker_ids=payload.workerIds if payload else None)
    db.commit()
    return _serialize_one_booking(db, booking_id)


@router.post("/bookings/{booking_id}/dispatch/withdraw")
def admin_withdraw_round(
    booking_id: str,
    payload: WithdrawRequest | None = None,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    withdraw_round(db, booking_id, admin, reason=payload.reason if payload else "Withdrawn by admin")
    db.commit()
    return _serialize_one_booking(db, booking_id)


@router.post("/bookings/{booking_id}/dispatch/reassign")
def admin_reassign(
    booking_id: str,
    payload: ReassignRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    reassign_booking(
        db,
        booking_id,
        admin,
        reason=payload.reason,
        auto_broadcast=payload.autoBroadcast,
        worker_ids=payload.workerIds,
    )
    db.commit()
    return _serialize_one_booking(db, booking_id)


@router.post("/bookings/{booking_id}/cancel")
def admin_cancel(
    booking_id: str,
    payload: CancelRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    booking_peek = db.execute(select(Booking.id, Booking.booking_date).where(Booking.id == booking_id)).first()
    if not booking_peek:
        raise HTTPException(status_code=404, detail={"code": "BOOKING_NOT_FOUND", "message": "Booking not found."})
    acquire_capacity_lock(db, booking_peek.booking_date)
    b = db.execute(select(Booking).where(Booking.id == booking_id).with_for_update()).scalar_one()
    if b.status == "COMPLETED":
        raise HTTPException(status_code=409, detail={"code": "INVALID_STATE", "message": "Completed bookings cannot be cancelled."})
    if b.status == "CANCELLED":
        return _serialize_one_booking(db, b.id)

    now = db_now(db)
    prior = b.status
    prev_worker = b.assigned_worker_id
    close_open_round_for_cancel(db, b.id, payload.reason, now_ts=now)
    release_booking_reservation(db, b.id, f"Admin cancelled: {payload.reason}", now_ts=now)

    b.status = "CANCELLED"
    b.assigned_worker_id = None
    b.cancelled_at = now
    b.cancelled_date_ist = to_ist_date(now)
    b.cancel_reason = payload.reason.strip()[:240]
    b.cancelled_by = "ADMIN"
    add_event(db, b.id, "ADMIN", admin.name, "Cancelled booking — capacity released", prior, "CANCELLED", detail=b.cancel_reason, tone="error", created_at=now)
    if prev_worker:
        add_notification(db, "WORKER", f"Visit cancelled · {b.id}", "Admin cancelled this booking.", "DISPATCH", "info", b.id, prev_worker)
    db.commit()
    return _serialize_one_booking(db, b.id)


@router.post("/bookings/{booking_id}/reschedule")
def admin_reschedule(
    booking_id: str,
    payload: AdminRescheduleRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    booking_peek = db.execute(select(Booking.id, Booking.booking_date).where(Booking.id == booking_id)).first()
    if not booking_peek:
        raise HTTPException(status_code=404, detail={"code": "BOOKING_NOT_FOUND", "message": "Booking not found."})
    acquire_capacity_lock(db, payload.newDate)
    b = db.execute(select(Booking).where(Booking.id == booking_id).with_for_update()).scalar_one()
    if b.status in ("COMPLETED", "CANCELLED", "EN_ROUTE", "IN_PROGRESS"):
        raise HTTPException(status_code=409, detail={"code": "INVALID_STATE", "message": f"Cannot reschedule while status is {b.status}."})

    now = db_now(db)
    start_utc = ist_date_slot_to_utc(payload.newDate, payload.newSlotMinutes)
    end_utc = start_utc + timedelta(minutes=b.duration_minutes)
    buf_end_utc = end_utc + timedelta(minutes=b.travel_buffer_minutes)
    cand = DemandItem("__resched__", b.service_area_id, payload.newSlotMinutes, payload.newSlotMinutes + b.duration_minutes + b.travel_buffer_minutes, start_utc, buf_end_utc)
    if not check_feasible_capacity(db, payload.newDate, candidate=cand, exclude_booking_id=b.id):
        raise HTTPException(status_code=409, detail={"code": "SLOT_FULL", "message": "No feasible capacity for the requested new time."})

    old_label = f"{b.booking_date.isoformat()} slot {b.slot_minutes}"
    prior = b.status
    prev_worker = b.assigned_worker_id
    close_open_round_for_cancel(db, b.id, "Rescheduled", now_ts=now)
    release_booking_reservation(db, b.id, "Rescheduled", now_ts=now)

    b.booking_date = payload.newDate
    b.slot_minutes = payload.newSlotMinutes
    b.scheduled_start_utc = start_utc
    b.scheduled_end_utc = end_utc
    b.buffered_end_utc = buf_end_utc
    b.assigned_worker_id = None
    b.status = "REQUESTED"
    b.needs_reassignment = True

    add_event(
        db, b.id, "ADMIN", admin.name,
        "Rescheduled & reopened for dispatch",
        prior, "REQUESTED",
        detail=f"From {old_label} to {payload.newDate.isoformat()} slot {payload.newSlotMinutes}. Reason: {payload.reason}",
        tone="info", created_at=now,
    )
    if prev_worker:
        add_notification(db, "WORKER", f"Visit rescheduled · {b.id}", "Booking moved to a new slot and reopened.", "DISPATCH", "info", b.id, prev_worker)
    db.commit()
    return _serialize_one_booking(db, b.id)


@router.post("/bookings/{booking_id}/reschedule-requests/{req_id}/approve")
def admin_approve_reschedule_request(
    booking_id: str,
    req_id: str,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rr = db.execute(
        select(RescheduleRequest).where(
            RescheduleRequest.id == req_id,
            RescheduleRequest.booking_id == booking_id,
            RescheduleRequest.status == "PENDING",
        ).with_for_update()
    ).scalar_one_or_none()
    if not rr:
        raise HTTPException(status_code=404, detail={"code": "REQUEST_NOT_FOUND", "message": "Pending reschedule request not found."})

    # Delegate to the exact same reschedule rules (rechecks capacity, releases old reservation, reopens dispatch)
    res = admin_reschedule(
        booking_id,
        AdminRescheduleRequest(
            newDate=rr.requested_date,
            newSlotMinutes=rr.requested_slot_minutes,
            reason=rr.reason or "Approved customer reschedule request",
        ),
        admin=admin,
        db=db,
    )
    rr_fresh = db.execute(select(RescheduleRequest).where(RescheduleRequest.id == req_id)).scalar_one()
    rr_fresh.status = "APPROVED"
    rr_fresh.resolved_by_account_id = admin.id
    rr_fresh.resolved_at = db_now(db)
    db.commit()
    return res


@router.post("/bookings/{booking_id}/reschedule-requests/{req_id}/reject")
def admin_reject_reschedule_request(
    booking_id: str,
    req_id: str,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rr = db.execute(
        select(RescheduleRequest).where(
            RescheduleRequest.id == req_id,
            RescheduleRequest.booking_id == booking_id,
            RescheduleRequest.status == "PENDING",
        ).with_for_update()
    ).scalar_one_or_none()
    if not rr:
        raise HTTPException(status_code=404, detail={"code": "REQUEST_NOT_FOUND", "message": "Pending reschedule request not found."})
    now = db_now(db)
    rr.status = "REJECTED"
    rr.resolved_by_account_id = admin.id
    rr.resolved_at = now
    add_event(db, booking_id, "ADMIN", admin.name, "Declined customer reschedule request (original visit kept)", tone="info", created_at=now)
    db.commit()
    return _serialize_one_booking(db, booking_id)


@router.post("/bookings/{booking_id}/issue/resolve")
def admin_resolve_issue(
    booking_id: str,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    issues = db.execute(
        select(BookingIssue).where(BookingIssue.booking_id == booking_id, BookingIssue.resolved.is_(False))
    ).scalars().all()
    now = db_now(db)
    for iss in issues:
        iss.resolved = True
        iss.resolved_at = now
        iss.resolved_by_account_id = admin.id
        iss.updated_at = now
    if issues:
        add_event(db, booking_id, "ADMIN", admin.name, f"Resolved {len(issues)} reported issue(s)", tone="success", created_at=now)
    db.commit()
    return _serialize_one_booking(db, booking_id)


@router.post("/bookings/{booking_id}/payments/confirm")
def admin_confirm_payment(
    booking_id: str,
    payload: ConfirmPaymentRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    b = db.execute(
        select(Booking)
        .options(selectinload(Booking.receipt), selectinload(Booking.payment_reports))
        .where(Booking.id == booking_id)
        .with_for_update()
    ).scalar_one_or_none()
    if not b:
        raise HTTPException(status_code=404, detail={"code": "BOOKING_NOT_FOUND", "message": "Booking not found."})
    if b.status != "COMPLETED":
        raise HTTPException(status_code=409, detail={"code": "INVALID_STATE", "message": "Confirm payment only after wash completion."})
    if b.receipt is not None:
        raise HTTPException(status_code=409, detail={"code": "ALREADY_CONFIRMED", "message": "Payment receipt has already been confirmed."})

    now = db_now(db)
    collected_date = payload.collectedDateIst or to_ist_date(now)

    pending_reports = [r for r in b.payment_reports if r.status == "PENDING_REVIEW"]
    for pr in pending_reports:
        pr.status = "CONFIRMED"

    receipt = PaymentReceipt(
        id=new_id("rcpt"),
        booking_id=b.id,
        amount_paise=b.price_paise,
        method=payload.method,
        collector_worker_id=payload.collectorWorkerId,
        confirmed_by_account_id=admin.id,
        confirmed_at=now,
        collected_date_ist=collected_date,
        note=(payload.note or "").strip()[:300] or None,
    )
    db.add(receipt)
    add_event(
        db,
        b.id,
        "ADMIN",
        admin.name,
        f"Confirmed {payload.method} receipt of ₹{b.price_paise // 100}",
        detail=f"Collection date (IST): {collected_date.isoformat()}",
        tone="success",
        created_at=now,
    )
    db.commit()
    return _serialize_one_booking(db, b.id)


# --- Workers ---
@router.get("/workers")
def admin_list_workers(
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    id_to_name, _ = _area_maps(db)
    rows = db.execute(
        select(Worker)
        .options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves))
        .order_by(Worker.name)
    ).scalars().all()
    return [serialize_worker_admin(w, id_to_name) for w in rows]


@router.post("/workers")
def admin_save_worker(
    payload: SaveWorkerRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if payload.shiftEndMinutes <= payload.shiftStartMinutes:
        raise HTTPException(status_code=400, detail={"code": "INVALID_SHIFT", "message": "Shift end must be after start."})
    id_to_name, name_to_id = _area_maps(db)
    now = db_now(db)

    if payload.id:
        w = db.execute(
            select(Worker).options(selectinload(Worker.account), selectinload(Worker.leaves)).where(Worker.id == payload.id)
        ).scalar_one_or_none()
        if not w:
            raise HTTPException(status_code=404, detail={"code": "WORKER_NOT_FOUND", "message": "Worker not found."})
        w.name = payload.name.strip()
        w.phone = payload.phone.strip()
        w.role_label = payload.roleLabel.strip()
        w.avatar_initials = payload.avatarInitials.strip().upper()[:4]
        w.avatar_color = payload.avatarColor
        w.shift_start_minutes = payload.shiftStartMinutes
        w.shift_end_minutes = payload.shiftEndMinutes
        if w.account:
            w.account.name = w.name
            w.account.phone = w.phone
            if payload.password:
                w.account.password_hash = hash_password(payload.password)
    else:
        email = (payload.email or f"{payload.name.lower().replace(' ', '.')}@brightcarwash.demo").strip().lower()
        existing_acc = db.execute(select(StaffAccount).where(StaffAccount.email == email)).scalar_one_or_none()
        if existing_acc:
            raise HTTPException(status_code=409, detail={"code": "EMAIL_EXISTS", "message": "An account with this email already exists."})
        raw_pw = payload.password or generate_token(12)
        acc = StaffAccount(
            id=new_id("acc"),
            email=email,
            phone=payload.phone.strip(),
            name=payload.name.strip(),
            role="WORKER",
            password_hash=hash_password(raw_pw),
            active=payload.active,
            avatar_initials=payload.avatarInitials.strip().upper()[:4],
        )
        db.add(acc)
        db.flush()
        w = Worker(
            id=new_id("wrk"),
            account_id=acc.id,
            name=payload.name.strip(),
            phone=payload.phone.strip(),
            role_label=payload.roleLabel.strip(),
            avatar_initials=payload.avatarInitials.strip().upper()[:4],
            avatar_color=payload.avatarColor,
            shift_start_minutes=payload.shiftStartMinutes,
            shift_end_minutes=payload.shiftEndMinutes,
            active=payload.active,
            approval_status="APPROVED",
            joined_date=to_ist_date(now),
        )
        db.add(w)
        db.flush()

    # Sync service areas (accept either area ID or display name)
    db.execute(delete(WorkerServiceArea).where(WorkerServiceArea.worker_id == w.id))
    for item in payload.serviceAreas:
        aid = item if item in id_to_name else name_to_id.get(item)
        if aid:
            db.add(WorkerServiceArea(worker_id=w.id, service_area_id=aid))

    db.commit()
    w_fresh = db.execute(
        select(Worker).options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves)).where(Worker.id == w.id)
    ).scalar_one()
    return serialize_worker_admin(w_fresh, id_to_name)


@router.post("/workers/{worker_id}/toggle-active")
def admin_toggle_worker_active(
    worker_id: str,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    w = db.execute(
        select(Worker).options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves)).where(Worker.id == worker_id).with_for_update()
    ).scalar_one_or_none()
    if not w:
        raise HTTPException(status_code=404, detail={"code": "WORKER_NOT_FOUND", "message": "Worker not found."})
    if w.approval_status == "PENDING":
        raise HTTPException(
            status_code=400,
            detail={"code": "APPROVAL_REQUIRED", "message": "Approve or reject this pending worker registration first."},
        )

    now = db_now(db)
    w.active = not w.active
    if w.account:
        w.account.active = w.active

    flagged = 0
    if not w.active:
        # Immediately revoke all sessions for deactivated worker.
        revoke_all_sessions_for_account(db, w.account_id, now_ts=now)

        # Flag future CONFIRMED jobs for reassignment and release their reservations without deleting history.
        affected = db.execute(
            select(Booking).where(
                Booking.assigned_worker_id == w.id,
                Booking.status.in_(("CONFIRMED", "EN_ROUTE", "IN_PROGRESS")),
            ).with_for_update()
        ).scalars().all()
        for b in affected:
            if b.status == "CONFIRMED":
                release_booking_reservation(db, b.id, "Worker deactivated", now_ts=now)
                b.assigned_worker_id = None
                b.status = "REQUESTED"
                b.needs_reassignment = True
                add_event(db, b.id, "SYSTEM", admin.name, f"Worker {w.name} deactivated — returned to queue", "CONFIRMED", "REQUESTED", tone="error", created_at=now)
                flagged += 1
            else:
                b.needs_reassignment = True
                add_event(db, b.id, "SYSTEM", admin.name, f"Worker {w.name} deactivated during active visit — admin intervention required", tone="error", created_at=now)
                add_notification(db, "ADMIN", f"Deactivated worker on active job · {b.id}", "Immediate dispatcher intervention required.", "WORKER", "error", b.id)

        # Mark any open pending invitations for this worker withdrawn.
        from app.models import DispatchInvitation, DispatchRound
        pending_invs = db.execute(
            select(DispatchInvitation).where(DispatchInvitation.worker_id == w.id, DispatchInvitation.outcome == "PENDING").with_for_update()
        ).scalars().all()
        for inv in pending_invs:
            inv.outcome = "WITHDRAWN"
            inv.responded_at = now
            inv.reason = "Worker deactivated"
            db.flush()
            rem = db.execute(
                select(DispatchInvitation).where(DispatchInvitation.round_id == inv.round_id, DispatchInvitation.outcome == "PENDING")
            ).scalars().all()
            if not rem:
                rnd = db.execute(select(DispatchRound).where(DispatchRound.id == inv.round_id).with_for_update()).scalar_one_or_none()
                if rnd and rnd.status == "OPEN":
                    rnd.status = "WITHDRAWN"
                    rnd.closed_at = now
                    bk = db.execute(select(Booking).where(Booking.id == rnd.booking_id).with_for_update()).scalar_one_or_none()
                    if bk and bk.status == "OFFERED":
                        bk.status = "REQUESTED"
                        bk.needs_reassignment = True

    db.commit()
    id_to_name, _ = _area_maps(db)
    w_fresh = db.execute(
        select(Worker).options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves)).where(Worker.id == w.id)
    ).scalar_one()
    return {"worker": serialize_worker_admin(w_fresh, id_to_name), "flaggedBookings": flagged}


@router.post("/workers/{worker_id}/approve")
def admin_approve_worker(
    worker_id: str,
    payload: ApproveWorkerRequest | None = None,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    w = db.execute(
        select(Worker)
        .options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves))
        .where(Worker.id == worker_id)
        .with_for_update()
    ).scalar_one_or_none()
    if not w:
        raise HTTPException(status_code=404, detail={"code": "WORKER_NOT_FOUND", "message": "Worker not found."})

    id_to_name, name_to_id = _area_maps(db)
    if payload:
        next_start = payload.shiftStartMinutes if payload.shiftStartMinutes is not None else w.shift_start_minutes
        next_end = payload.shiftEndMinutes if payload.shiftEndMinutes is not None else w.shift_end_minutes
        if next_end <= next_start:
            raise HTTPException(status_code=400, detail={"code": "INVALID_SHIFT", "message": "Shift end must be after start."})
        w.shift_start_minutes = next_start
        w.shift_end_minutes = next_end
        if payload.roleLabel:
            w.role_label = payload.roleLabel.strip()
        if payload.serviceAreas is not None:
            db.execute(delete(WorkerServiceArea).where(WorkerServiceArea.worker_id == w.id))
            for item in payload.serviceAreas:
                aid = item if item in id_to_name else name_to_id.get(item)
                if aid:
                    db.add(WorkerServiceArea(worker_id=w.id, service_area_id=aid))

    w.approval_status = "APPROVED"
    w.active = True
    if w.account:
        w.account.active = True

    add_notification(
        db,
        "WORKER",
        "Welcome to BRIGHT!",
        f"Your worker account was approved by {admin.name}. You can now receive and accept wash offers.",
        "WORKER",
        "success",
        recipient_worker_id=w.id,
    )
    db.commit()

    if w.account and w.account.email:
        send_worker_approved_email(w.account.email, w.name)

    w_fresh = db.execute(
        select(Worker)
        .options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves))
        .where(Worker.id == w.id)
    ).scalar_one()
    return serialize_worker_admin(w_fresh, id_to_name)


@router.post("/workers/{worker_id}/reject")
def admin_reject_worker(
    worker_id: str,
    payload: RejectWorkerRequest | None = None,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    w = db.execute(
        select(Worker)
        .options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves))
        .where(Worker.id == worker_id)
        .with_for_update()
    ).scalar_one_or_none()
    if not w:
        raise HTTPException(status_code=404, detail={"code": "WORKER_NOT_FOUND", "message": "Worker not found."})

    now = db_now(db)
    w.approval_status = "REJECTED"
    w.active = False
    if w.account:
        w.account.active = False
    revoke_all_sessions_for_account(db, w.account_id, now_ts=now)
    db.commit()

    id_to_name, _ = _area_maps(db)
    w_fresh = db.execute(
        select(Worker)
        .options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves))
        .where(Worker.id == w.id)
    ).scalar_one()
    return serialize_worker_admin(w_fresh, id_to_name)


@router.post("/workers/{worker_id}/leaves", status_code=201)
def admin_add_worker_leave(
    worker_id: str,
    payload: LeaveRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if payload.endDate < payload.startDate:
        raise HTTPException(status_code=400, detail={"code": "INVALID_RANGE", "message": "End date cannot be before start date."})
    w = db.execute(select(Worker).where(Worker.id == worker_id)).scalar_one_or_none()
    if not w:
        raise HTTPException(status_code=404, detail={"code": "WORKER_NOT_FOUND", "message": "Worker not found."})
    lv = WorkerLeave(
        id=new_id("lv"),
        worker_id=w.id,
        start_date=payload.startDate,
        end_date=payload.endDate,
        reason=payload.reason.strip(),
    )
    db.add(lv)
    # Surface any confirmed bookings affected by the newly added leave to Admin.
    affected = db.execute(
        select(Booking).where(
            Booking.assigned_worker_id == w.id,
            Booking.booking_date >= payload.startDate,
            Booking.booking_date <= payload.endDate,
            Booking.status.in_(("CONFIRMED",)),
        )
    ).scalars().all()
    for b in affected:
        b.needs_reassignment = True
        add_notification(db, "ADMIN", f"Leave conflict · {b.id}", f"{w.name} marked on leave during confirmed visit.", "WORKER", "warning", b.id)
    db.commit()
    id_to_name, _ = _area_maps(db)
    w_fresh = db.execute(
        select(Worker).options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves)).where(Worker.id == w.id)
    ).scalar_one()
    return serialize_worker_admin(w_fresh, id_to_name)


@router.delete("/workers/{worker_id}/leaves/{leave_id}")
def admin_remove_worker_leave(
    worker_id: str,
    leave_id: str,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    lv = db.execute(select(WorkerLeave).where(WorkerLeave.id == leave_id, WorkerLeave.worker_id == worker_id)).scalar_one_or_none()
    if lv:
        db.delete(lv)
        db.commit()
    id_to_name, _ = _area_maps(db)
    w_fresh = db.execute(
        select(Worker).options(selectinload(Worker.account), selectinload(Worker.area_links), selectinload(Worker.leaves)).where(Worker.id == worker_id)
    ).scalar_one()
    return serialize_worker_admin(w_fresh, id_to_name)


# --- Catalog & Settings ---
@router.get("/packages")
def admin_list_packages(admin: StaffAccount = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.execute(select(WashPackage).order_by(WashPackage.sort_order)).scalars().all()
    return [serialize_wash_package(p) for p in rows]


@router.put("/packages/{package_id}")
def admin_save_package(
    package_id: str,
    payload: SavePackageRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    p = db.execute(select(WashPackage).where(WashPackage.id == package_id)).scalar_one_or_none()
    if p is None:
        p = WashPackage(id=package_id)
        db.add(p)
    p.name = payload.name.strip()
    p.description = payload.description.strip()
    p.inclusions = [
        {"id": "".join(ch.lower() if ch.isalnum() else "_" for ch in lbl).strip("_")[:48] or f"item_{i}", "label": lbl}
        for i, lbl in enumerate(payload.inclusions)
    ]
    p.duration_minutes = payload.durationMinutes
    p.price_hatchback_paise = max(0, int(payload.prices.get("hatchback", 0)) * 100)
    p.price_sedan_paise = max(0, int(payload.prices.get("sedan", 0)) * 100)
    p.price_suv_muv_paise = max(0, int(payload.prices.get("suv_muv", 0)) * 100)
    p.active = payload.active
    p.badge = payload.badge
    db.commit()
    return serialize_wash_package(p)


@router.get("/vehicles")
def admin_list_vehicles(admin: StaffAccount = Depends(require_admin), db: Session = Depends(get_db)):
    return [serialize_vehicle_category(c) for c in db.execute(select(VehicleCategory)).scalars().all()]


@router.put("/vehicles/{key}")
def admin_save_vehicle(
    key: Literal["hatchback", "sedan", "suv_muv"],
    payload: SaveVehicleCategoryRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    c = db.execute(select(VehicleCategory).where(VehicleCategory.key == key)).scalar_one_or_none()
    if c is None:
        c = VehicleCategory(key=key)
        db.add(c)
    c.label = payload.label.strip()
    c.description = payload.description.strip()
    c.sample_models = payload.sampleModels
    c.active = payload.active
    db.commit()
    return serialize_vehicle_category(c)


@router.get("/service-areas")
def admin_list_areas(admin: StaffAccount = Depends(require_admin), db: Session = Depends(get_db)):
    return [serialize_service_area(a) for a in db.execute(select(ServiceArea).order_by(ServiceArea.name)).scalars().all()]


@router.put("/service-areas/{area_id}")
def admin_save_area(
    area_id: str,
    payload: SaveServiceAreaRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    a = db.execute(select(ServiceArea).where(ServiceArea.id == area_id)).scalar_one_or_none()
    if a is None:
        a = ServiceArea(id=area_id)
        db.add(a)
    a.name = payload.name.strip()
    a.zone_label = payload.zoneLabel.strip()
    a.travel_buffer_minutes = payload.travelBufferMinutes
    a.active = payload.active
    a.notes = payload.notes
    db.commit()
    return serialize_service_area(a)


@router.get("/customers")
def admin_list_customers(admin: StaffAccount = Depends(require_admin), db: Session = Depends(get_db)):
    bookings = db.execute(select(Booking).options(selectinload(Booking.receipt)).order_by(Booking.booking_date.desc())).scalars().all()
    grouped: dict[str, dict] = {}
    for b in bookings:
        key = b.customer_phone_norm or b.customer_phone
        entry = grouped.setdefault(
            key,
            {
                "key": key,
                "name": b.customer_name,
                "phone": b.customer_phone,
                "localities": set(),
                "vehicles": {},
                "totalBookings": 0,
                "completedBookings": 0,
                "cancelledBookings": 0,
                "totalCompletedValue": 0,
                "totalPaid": 0,
                "outstandingAmount": 0,
                "lastVisitDate": b.booking_date.isoformat(),
                "bookingIds": [],
            },
        )
        entry["localities"].add(b.locality)
        entry["vehicles"][b.vehicle_model] = {"model": b.vehicle_model, "category": b.vehicle_category}
        entry["totalBookings"] += 1
        entry["bookingIds"].append(b.id)
        if b.booking_date.isoformat() > entry["lastVisitDate"]:
            entry["lastVisitDate"] = b.booking_date.isoformat()
        if b.status == "COMPLETED":
            entry["completedBookings"] += 1
            entry["totalCompletedValue"] += b.price_paise // 100
            if b.receipt:
                entry["totalPaid"] += b.receipt.amount_paise // 100
            else:
                entry["outstandingAmount"] += b.price_paise // 100
        elif b.status == "CANCELLED":
            entry["cancelledBookings"] += 1

    return [
        {
            **v,
            "localities": sorted(v["localities"]),
            "vehicles": list(v["vehicles"].values()),
        }
        for v in sorted(grouped.values(), key=lambda x: x["lastVisitDate"], reverse=True)
    ]


@router.get("/notifications")
def admin_notifications(admin: StaffAccount = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Notification).where(Notification.recipient_role == "ADMIN").order_by(Notification.created_at.desc()).limit(100)
    ).scalars().all()
    return [serialize_notification(n) for n in rows]


@router.post("/notifications/{notification_id}/read")
def admin_mark_notification_read(notification_id: str, admin: StaffAccount = Depends(require_admin), db: Session = Depends(get_db)):
    n = db.execute(select(Notification).where(Notification.id == notification_id, Notification.recipient_role == "ADMIN")).scalar_one_or_none()
    if n:
        n.read = True
        db.commit()
    return {"ok": True}


@router.post("/notifications/read-all")
def admin_mark_all_read(admin: StaffAccount = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.execute(select(Notification).where(Notification.recipient_role == "ADMIN", Notification.read.is_(False))).scalars().all()
    for n in rows:
        n.read = True
    db.commit()
    return {"ok": True}


@router.get("/settings")
def admin_get_settings(admin: StaffAccount = Depends(require_admin), db: Session = Depends(get_db)):
    return serialize_settings(get_company_settings(db))


@router.put("/settings")
def admin_update_settings(
    payload: UpdateSettingsRequest,
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if payload.operatingEndMinutes <= payload.operatingStartMinutes:
        raise HTTPException(status_code=400, detail={"code": "INVALID_HOURS", "message": "Operating end must be after start."})
    s = get_company_settings(db)
    s.company_name = payload.companyName.strip()
    s.city = payload.city.strip()
    s.state = payload.state.strip()
    s.phone = payload.phone.strip()
    s.whatsapp = payload.whatsapp.strip()
    s.instagram = payload.instagram.strip()
    s.email = payload.email.strip()
    s.operating_start_minutes = payload.operatingStartMinutes
    s.operating_end_minutes = payload.operatingEndMinutes
    s.slot_increment_minutes = payload.slotIncrementMinutes
    s.advance_notice_minutes = payload.advanceNoticeMinutes
    s.travel_buffer_minutes = payload.travelBufferMinutes
    s.offer_expiry_minutes = payload.offerExpiryMinutes
    s.max_advance_days = payload.maxAdvanceDays
    s.dispatch_mode = payload.dispatchMode
    s.updated_at = db_now(db)
    db.commit()
    return serialize_settings(s)


# --- Reports & Protected CSV Exports ---
@router.get("/reports/daily")
def admin_daily_report(
    date_param: date = Query(..., alias="date"),
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    reconcile_expired_rounds(db)
    db.commit()
    return build_daily_report(db, date_param)


@router.get("/reports/daily/csv")
def admin_daily_report_csv(
    date_param: date = Query(..., alias="date"),
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rep = build_daily_report(db, date_param)
    csv_text = daily_report_to_csv(rep)
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="bright-daily-{date_param.isoformat()}.csv"'},
    )


@router.get("/reports/monthly")
def admin_monthly_report(
    month: str = Query(..., pattern=r"^\d{4}-\d{2}$"),
    workerId: str | None = Query(default=None),
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    reconcile_expired_rounds(db)
    db.commit()
    return build_monthly_report(db, month, worker_id=workerId or None)


@router.get("/reports/monthly/csv")
def admin_monthly_report_csv(
    month: str = Query(..., pattern=r"^\d{4}-\d{2}$"),
    workerId: str | None = Query(default=None),
    admin: StaffAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rep = build_monthly_report(db, month, worker_id=workerId or None)
    csv_text = monthly_report_to_csv(rep)
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="bright-monthly-{month}.csv"'},
    )
