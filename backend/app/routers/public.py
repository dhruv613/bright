"""Public catalog, availability, booking submission, and customer-scoped tracking."""
from __future__ import annotations

from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import select, text
from sqlalchemy.orm import Session, selectinload

from app.capacity import (
    DemandItem,
    acquire_capacity_lock,
    check_feasible_capacity,
    compute_available_slots,
    find_alternative_slots,
    get_company_settings,
)
from app.config import get_settings
from app.db import db_now, get_db
from app.dispatch import add_event, add_notification, close_open_round_for_cancel, reconcile_expired_rounds, release_booking_reservation
from app.models import (
    Booking,
    BookingChecklistItem,
    CustomerAccount,
    CustomerSession,
    CustomerTrackingGrant,
    RescheduleRequest,
    ServiceArea,
    VehicleCategory,
    WashPackage,
    Worker,
)
from app.security import (
    canonical_request_hash,
    client_ip_key,
    enforce_rate_limit,
    generate_token,
    get_current_customer_session,
    get_current_tracking_grant,
    lookup_idempotency,
    new_id,
    set_track_cookies,
    sha256_hex,
    store_idempotency,
    verify_origin_if_present,
)
from app.serializers import (
    serialize_customer_tracking,
    serialize_service_area,
    serialize_settings,
    serialize_vehicle_category,
    serialize_wash_package,
)
from app.time_utils import ist_date_slot_to_utc, normalize_phone, to_ist_date

router = APIRouter(tags=["public", "tracking"])


class PublicBookingCreateRequest(BaseModel):
    serviceAreaId: str = Field(..., min_length=1, max_length=64)
    vehicleCategory: Literal["hatchback", "sedan", "suv_muv"]
    serviceId: str = Field(..., min_length=1, max_length=64)
    bookingDate: date
    slotMinutes: int = Field(..., ge=0, le=1439)
    expectedPricePaise: int | None = Field(default=None, ge=0)
    customerName: str = Field(..., min_length=2, max_length=120)
    customerPhone: str = Field(..., min_length=10, max_length=24)
    vehicleModel: str = Field(..., min_length=2, max_length=120)
    address: str = Field(..., min_length=5, max_length=500)
    pinCode: str | None = Field(default=None, max_length=12)
    landmark: str | None = Field(default=None, max_length=160)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    accessNotes: str | None = Field(default=None, max_length=500)
    hasParkingPermission: bool = True
    hasWater: bool = True
    hasPower: bool = True
    idempotencyKey: str | None = Field(default=None, max_length=160)


class TrackingExchangeRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=256)


class CustomerCancelRequest(BaseModel):
    reason: str = Field(default="Cancelled by customer", max_length=300)


class CustomerRescheduleRequest(BaseModel):
    requestedDate: date
    requestedSlotMinutes: int = Field(..., ge=0, le=1439)
    reason: str = Field(default="", max_length=300)


@router.get("/api/public/catalog")
def public_catalog(db: Session = Depends(get_db)):
    now = db_now(db)
    settings = get_company_settings(db)
    areas = db.execute(select(ServiceArea).where(ServiceArea.active.is_(True)).order_by(ServiceArea.name)).scalars().all()
    categories = db.execute(select(VehicleCategory).where(VehicleCategory.active.is_(True))).scalars().all()
    packages = db.execute(select(WashPackage).where(WashPackage.active.is_(True)).order_by(WashPackage.sort_order)).scalars().all()
    return {
        "business": {
            "companyName": settings.company_name,
            "city": settings.city,
            "state": settings.state,
            "phone": settings.phone,
            "whatsapp": settings.whatsapp,
            "instagram": settings.instagram,
            "timezone": settings.timezone,
            "currency": settings.currency,
            "operatingStartMinutes": settings.operating_start_minutes,
            "operatingEndMinutes": settings.operating_end_minutes,
            "slotIncrementMinutes": settings.slot_increment_minutes,
            "advanceNoticeMinutes": settings.advance_notice_minutes,
            "travelBufferMinutes": settings.travel_buffer_minutes,
            "maxAdvanceDays": settings.max_advance_days,
        },
        "demoNotice": "",
        "serviceAreas": [serialize_service_area(a) for a in areas],
        "vehicleCategories": [serialize_vehicle_category(c) for c in categories],
        "packages": [serialize_wash_package(p) for p in packages],
        "serverNow": now.isoformat(),
        "todayIst": to_ist_date(now).isoformat(),
    }


@router.get("/api/public/availability")
def public_availability(
    bookingDate: date = Query(...),
    serviceId: str = Query(...),
    serviceAreaId: str = Query(...),
    db: Session = Depends(get_db),
):
    reconcile_expired_rounds(db)
    db.commit()

    pkg = db.execute(select(WashPackage).where(WashPackage.id == serviceId, WashPackage.active.is_(True))).scalar_one_or_none()
    if not pkg:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "PACKAGE_NOT_FOUND", "message": "Selected wash package is unavailable."},
        )
    area = db.execute(select(ServiceArea).where(ServiceArea.id == serviceAreaId, ServiceArea.active.is_(True))).scalar_one_or_none()
    if not area:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "OUT_OF_AREA", "message": "Selected locality is outside our current Mehsana coverage area."},
        )
    slots = compute_available_slots(db, bookingDate, pkg, area)
    now = db_now(db)
    return {
        "date": bookingDate.isoformat(),
        "serviceId": pkg.id,
        "serviceAreaId": area.id,
        "durationMinutes": pkg.duration_minutes,
        "timezone": "Asia/Kolkata",
        "slots": slots,
        "serverNow": now.isoformat(),
    }


@router.post("/api/public/bookings", status_code=status.HTTP_201_CREATED)
def create_public_booking(
    payload: PublicBookingCreateRequest,
    request: Request,
    x_idempotency_key: str | None = Header(default=None),
    customer_auth: tuple[CustomerSession, CustomerAccount] = Depends(get_current_customer_session),
    db: Session = Depends(get_db),
):
    _, customer = customer_auth
    verify_origin_if_present(request)
    ip = client_ip_key(request)
    enforce_rate_limit(db, f"booking_ip:{ip}", limit=20, window_seconds=300)

    phone_norm = normalize_phone(payload.customerPhone)
    if len(phone_norm) != 10 or phone_norm[0] not in "6789":
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_PHONE", "message": "Enter a valid 10-digit Indian mobile number."},
        )

    idem_key = (x_idempotency_key or payload.idempotencyKey or "").strip() or None
    req_hash = canonical_request_hash(payload.model_dump(mode="json"))
    if idem_key:
        cached = lookup_idempotency(db, "public_booking", customer.id, idem_key, req_hash)
        if cached:
            code, body = cached
            return JSONResponse(status_code=code, content=body)

    pkg = db.execute(select(WashPackage).where(WashPackage.id == payload.serviceId, WashPackage.active.is_(True))).scalar_one_or_none()
    if not pkg:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "PACKAGE_NOT_FOUND", "message": "Selected package is not available."},
        )
    area = db.execute(select(ServiceArea).where(ServiceArea.id == payload.serviceAreaId, ServiceArea.active.is_(True))).scalar_one_or_none()
    if not area:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "OUT_OF_AREA", "message": "Selected locality is outside our current Mehsana coverage area."},
        )

    server_price_paise = pkg.price_for_category(payload.vehicleCategory)
    if payload.expectedPricePaise is not None and payload.expectedPricePaise != server_price_paise:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "QUOTE_CHANGED",
                "message": "The price has updated. Please confirm the revised quote before submitting.",
                "currentPricePaise": server_price_paise,
                "currentAmountInr": server_price_paise // 100,
            },
        )

    settings = get_company_settings(db)
    acquire_capacity_lock(db, payload.bookingDate)
    now = db_now(db)
    reconcile_expired_rounds(db, now_ts=now)

    current_ist_date = to_ist_date(now)
    max_date = current_ist_date + timedelta(days=settings.max_advance_days)
    if payload.bookingDate < current_ist_date or payload.bookingDate > max_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_DATE", "message": f"Choose a date between today and {max_date.isoformat()}."},
        )

    buffer_minutes = max(settings.travel_buffer_minutes, area.travel_buffer_minutes)
    if (
        payload.slotMinutes < settings.operating_start_minutes
        or payload.slotMinutes + pkg.duration_minutes + buffer_minutes > settings.operating_end_minutes
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "OUTSIDE_HOURS", "message": "Selected time falls outside operating hours (incl. travel buffer)."},
        )

    start_utc = ist_date_slot_to_utc(payload.bookingDate, payload.slotMinutes)
    if start_utc < now + timedelta(minutes=settings.advance_notice_minutes):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "PAST_OR_NOTICE", "message": f"Bookings require at least {settings.advance_notice_minutes} minutes advance notice."},
        )

    end_utc = start_utc + timedelta(minutes=pkg.duration_minutes)
    buffered_end_utc = end_utc + timedelta(minutes=buffer_minutes)

    cand = DemandItem(
        key="__new__",
        service_area_id=area.id,
        start_min=payload.slotMinutes,
        end_min=payload.slotMinutes + pkg.duration_minutes + buffer_minutes,
        start_utc=start_utc,
        buffered_end_utc=buffered_end_utc,
    )
    if not check_feasible_capacity(db, payload.bookingDate, candidate=cand):
        alternatives = find_alternative_slots(db, payload.bookingDate, pkg, area, payload.slotMinutes, limit=4)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "SLOT_FULL",
                "message": "That time slot was just filled. Choose one of the available alternatives.",
                "alternatives": alternatives,
            },
        )

    ref_num = db.execute(text("SELECT nextval('booking_ref_seq')")).scalar_one()
    booking_id = f"BR-{ref_num}"
    access_uncertain = not (payload.hasParkingPermission and payload.hasWater and payload.hasPower)

    booking = Booking(
        id=booking_id,
        booking_date=payload.bookingDate,
        slot_minutes=payload.slotMinutes,
        scheduled_start_utc=start_utc,
        scheduled_end_utc=end_utc,
        buffered_end_utc=buffered_end_utc,
        customer_account_id=customer.id,
        customer_name=payload.customerName.strip(),
        customer_phone=payload.customerPhone.strip(),
        customer_phone_norm=phone_norm,
        vehicle_model=payload.vehicleModel.strip(),
        vehicle_category=payload.vehicleCategory,
        service_id=pkg.id,
        service_name=pkg.name,
        service_inclusions=pkg.inclusions,
        duration_minutes=pkg.duration_minutes,
        travel_buffer_minutes=buffer_minutes,
        price_paise=server_price_paise,
        service_area_id=area.id,
        locality=area.name,
        address=payload.address.strip(),
        pin_code=payload.pinCode.strip() if payload.pinCode else None,
        landmark=payload.landmark.strip() if payload.landmark else None,
        lat=payload.lat,
        lng=payload.lng,
        access_notes=payload.accessNotes.strip() if payload.accessNotes else None,
        has_parking_permission=payload.hasParkingPermission,
        has_water=payload.hasWater,
        has_power=payload.hasPower,
        access_uncertain=access_uncertain,
        status="REQUESTED",
        source="WEBSITE",
        created_at=now,
        created_date_ist=to_ist_date(now),
    )
    db.add(booking)
    db.flush()

    for idx, item in enumerate(pkg.inclusions or []):
        item_key = item["id"] if isinstance(item, dict) else f"item_{idx}"
        item_label = item["label"] if isinstance(item, dict) else str(item)
        db.add(
            BookingChecklistItem(
                id=new_id("chk"),
                booking_id=booking.id,
                item_key=str(item_key),
                label=str(item_label),
                sort_order=idx,
                completed=False,
            )
        )

    raw_track_token = generate_token(32)
    grant = CustomerTrackingGrant(
        id=new_id("trg"),
        booking_id=booking.id,
        token_digest=sha256_hex(raw_track_token),
        csrf_token=generate_token(24),
    )
    db.add(grant)

    add_event(
        db,
        booking.id,
        actor_type="CUSTOMER",
        actor_name=booking.customer_name,
        action="Booking request received",
        new_state="REQUESTED",
        detail=f"{pkg.name} ({payload.vehicleCategory}) in {area.name}",
        tone="info",
        created_at=now,
    )
    add_notification(
        db,
        recipient_role="ADMIN",
        booking_id=booking.id,
        title=f"New booking · {booking.id}",
        subtitle=f"{pkg.name} · {area.name} ({booking.booking_date.isoformat()})",
        category="DISPATCH",
        severity="warning" if access_uncertain else "info",
    )

    resp_body = {
        "reference": booking.id,
        "status": "REQUESTED",
        "statusLabel": "Request received",
        "bookingDate": booking.booking_date.isoformat(),
        "slotMinutes": booking.slot_minutes,
        "serviceName": booking.service_name,
        "vehicleCategory": booking.vehicle_category,
        "locality": booking.locality,
        "pricePaise": booking.price_paise,
        "amountInr": booking.price_paise // 100,
        "trackingPath": f"/track#t={raw_track_token}",
        "trackingToken": raw_track_token,
        "accessUncertain": access_uncertain,
        "serverNow": now.isoformat(),
    }
    store_idempotency(db, "public_booking", customer.id, idem_key, req_hash, 201, resp_body)
    db.commit()
    return JSONResponse(status_code=201, content=resp_body)


@router.post("/api/track/exchange")
def exchange_tracking_token(
    payload: TrackingExchangeRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    verify_origin_if_present(request)
    ip = client_ip_key(request)
    enforce_rate_limit(db, f"track_exchange:{ip}", limit=30, window_seconds=300)

    digest = sha256_hex(payload.token.strip())
    grant = db.execute(
        select(CustomerTrackingGrant).where(CustomerTrackingGrant.token_digest == digest)
    ).scalar_one_or_none()
    if not grant:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "INVALID_TRACKING_LINK", "message": "Tracking link is invalid or unavailable."},
        )

    now = db_now(db)
    app_settings = get_settings()
    raw_session = generate_token(32)
    grant.session_token_digest = sha256_hex(raw_session)
    grant.session_expires_at = now + timedelta(days=app_settings.track_session_ttl_days)
    db.commit()

    set_track_cookies(response, raw_session, grant.csrf_token, max_age_seconds=app_settings.track_session_ttl_days * 86400)
    return {"ok": True, "reference": grant.booking_id, "csrfToken": grant.csrf_token}


@router.get("/api/track/me")
def track_me(
    grant: CustomerTrackingGrant = Depends(get_current_tracking_grant),
    db: Session = Depends(get_db),
):
    reconcile_expired_rounds(db, booking_id=grant.booking_id)
    db.commit()

    booking = db.execute(
        select(Booking)
        .options(
            selectinload(Booking.events),
            selectinload(Booking.receipt),
            selectinload(Booking.payment_reports),
            selectinload(Booking.reschedule_requests),
        )
        .where(Booking.id == grant.booking_id)
    ).scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Booking not found."})

    worker_name = None
    if booking.assigned_worker_id:
        w = db.execute(select(Worker.name).where(Worker.id == booking.assigned_worker_id)).scalar_one_or_none()
        worker_name = w
    settings = get_company_settings(db)
    now = db_now(db)
    data = serialize_customer_tracking(booking, worker_name, settings, now)
    data["csrfToken"] = grant.csrf_token
    return data


def cancel_customer_booking_action(db: Session, booking_id: str, reason: str, actor_name: str = "Customer") -> dict:
    booking_peek = db.execute(select(Booking.id, Booking.booking_date).where(Booking.id == booking_id)).first()
    if not booking_peek:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Booking not found."})
    acquire_capacity_lock(db, booking_peek.booking_date)
    booking = db.execute(select(Booking).where(Booking.id == booking_id).with_for_update()).scalar_one()

    if booking.status == "CANCELLED":
        raise HTTPException(status_code=409, detail={"code": "ALREADY_CANCELLED", "message": "Booking is already cancelled."})
    if booking.status not in ("REQUESTED", "OFFERED", "CONFIRMED"):
        raise HTTPException(
            status_code=409,
            detail={
                "code": "CANCELLATION_BLOCKED",
                "message": "Travel or washing has started. Please call BRIGHT support to change this visit.",
            },
        )

    now = db_now(db)
    prior_state = booking.status
    prev_worker = booking.assigned_worker_id
    close_open_round_for_cancel(db, booking.id, "Cancelled by customer", now_ts=now)
    release_booking_reservation(db, booking.id, "Cancelled by customer", now_ts=now)

    booking.status = "CANCELLED"
    booking.assigned_worker_id = None
    booking.cancelled_at = now
    booking.cancelled_date_ist = to_ist_date(now)
    booking.cancel_reason = (reason or "").strip()[:240] or "Cancelled by customer"
    booking.cancelled_by = "CUSTOMER"

    add_event(
        db,
        booking.id,
        actor_type="CUSTOMER",
        actor_name=actor_name,
        action="Cancelled booking",
        prior_state=prior_state,
        new_state="CANCELLED",
        detail=booking.cancel_reason,
        tone="error",
        created_at=now,
    )
    add_notification(
        db,
        recipient_role="ADMIN",
        booking_id=booking.id,
        title=f"Customer cancelled · {booking.id}",
        subtitle=f"{booking.service_name} on {booking.booking_date.isoformat()} — capacity released.",
        category="DISPATCH",
        severity="warning",
    )
    if prev_worker:
        add_notification(
            db,
            recipient_role="WORKER",
            recipient_worker_id=prev_worker,
            booking_id=booking.id,
            title=f"Visit cancelled · {booking.id}",
            subtitle="Customer cancelled before travel.",
            category="DISPATCH",
            severity="info",
        )
    db.commit()
    return {"ok": True, "status": "CANCELLED"}


def reschedule_customer_booking_action(
    db: Session,
    booking_id: str,
    requested_date: date,
    requested_slot_minutes: int,
    reason: str,
    actor_name: str = "Customer",
) -> dict:
    booking = db.execute(select(Booking).where(Booking.id == booking_id).with_for_update()).scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Booking not found."})
    if booking.status not in ("REQUESTED", "OFFERED", "CONFIRMED"):
        raise HTTPException(
            status_code=409,
            detail={
                "code": "RESCHEDULE_BLOCKED",
                "message": "Please call BRIGHT support to change a visit once travel has begun.",
            },
        )
    settings = get_company_settings(db)
    now = db_now(db)
    start_utc = ist_date_slot_to_utc(requested_date, requested_slot_minutes)
    if start_utc < now + timedelta(minutes=settings.advance_notice_minutes):
        raise HTTPException(status_code=400, detail={"code": "PAST_OR_NOTICE", "message": "Choose a future available slot."})

    # Supersede any prior pending request while leaving the original booking intact!
    existing = db.execute(
        select(RescheduleRequest).where(
            RescheduleRequest.booking_id == booking.id,
            RescheduleRequest.status == "PENDING",
        )
    ).scalars().all()
    for rr in existing:
        rr.status = "REJECTED"
        rr.resolved_at = now

    new_req = RescheduleRequest(
        id=new_id("rsq"),
        booking_id=booking.id,
        requested_date=requested_date,
        requested_slot_minutes=requested_slot_minutes,
        reason=(reason or "").strip()[:240],
        status="PENDING",
        requested_by="CUSTOMER",
    )
    db.add(new_req)
    add_event(
        db,
        booking.id,
        actor_type="CUSTOMER",
        actor_name=actor_name,
        action="Requested new time (original visit unchanged)",
        detail=f"Requested {requested_date.isoformat()} slot {requested_slot_minutes}",
        tone="info",
        created_at=now,
    )
    add_notification(
        db,
        recipient_role="ADMIN",
        booking_id=booking.id,
        title=f"Reschedule request · {booking.id}",
        subtitle=f"Customer asked for {requested_date.isoformat()} — review required.",
        category="DISPATCH",
        severity="warning",
    )
    db.commit()
    return {"ok": True, "id": new_req.id, "status": "PENDING"}


@router.post("/api/track/cancel")
def track_cancel(
    payload: CustomerCancelRequest,
    grant: CustomerTrackingGrant = Depends(get_current_tracking_grant),
    db: Session = Depends(get_db),
):
    return cancel_customer_booking_action(db, grant.booking_id, payload.reason, actor_name="Customer")


@router.post("/api/track/reschedule-request")
def track_reschedule_request(
    payload: CustomerRescheduleRequest,
    grant: CustomerTrackingGrant = Depends(get_current_tracking_grant),
    db: Session = Depends(get_db),
):
    return reschedule_customer_booking_action(
        db,
        grant.booking_id,
        payload.requestedDate,
        payload.requestedSlotMinutes,
        payload.reason,
        actor_name="Customer",
    )
