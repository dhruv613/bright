"""Customer authentication (mobile/email + password) and customer-owned booking endpoints (/api/customer/*)."""
from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.capacity import get_company_settings
from app.config import get_settings
from app.db import db_now, get_db
from app.dispatch import reconcile_expired_rounds
from app.models import Booking, CustomerAccount, CustomerSession, Worker
from app.routers.public import (
    CustomerCancelRequest,
    CustomerRescheduleRequest,
    cancel_customer_booking_action,
    reschedule_customer_booking_action,
)
from app.security import (
    CUSTOMER_SESSION_COOKIE,
    clear_customer_cookies,
    client_ip_key,
    create_customer_session,
    enforce_rate_limit,
    get_current_customer_session,
    hash_password,
    new_id,
    set_customer_cookies,
    sha256_hex,
    verify_origin_if_present,
    verify_password,
)
from app.serializers import serialize_customer_tracking
from app.time_utils import normalize_phone

router = APIRouter(prefix="/api/customer", tags=["customer-auth"])

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class CustomerRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=10, max_length=24)
    email: str | None = Field(default=None, max_length=160)
    password: str = Field(..., min_length=6, max_length=200)


class CustomerLoginRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=200)


def _customer_auth_payload(customer: CustomerAccount, csrf_token: str, now) -> dict:
    return {
        "user": {
            "id": customer.id,
            "name": customer.name,
            "phone": customer.phone,
            "email": customer.email,
        },
        "csrfToken": csrf_token,
        "serverNow": now.isoformat(),
    }


@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
def customer_register(
    payload: CustomerRegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    verify_origin_if_present(request)
    ip = client_ip_key(request)
    name = payload.name.strip()
    phone = payload.phone.strip()
    phone_norm = normalize_phone(phone)
    email_clean = (payload.email or "").strip().lower() or None

    enforce_rate_limit(db, f"cust_reg_ip:{ip}", limit=15, window_seconds=900)
    enforce_rate_limit(db, f"cust_reg_phone:{phone_norm or 'invalid'}", limit=6, window_seconds=900)

    if len(name) < 2:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_NAME", "message": "Enter your full name (at least 2 characters)."},
        )
    if len(phone_norm) != 10 or phone_norm[0] not in "6789":
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_PHONE", "message": "Enter a valid 10-digit Indian mobile number."},
        )
    if email_clean and not EMAIL_REGEX.match(email_clean):
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_EMAIL", "message": "Enter a valid email address."},
        )

    existing_phone = db.execute(
        select(CustomerAccount).where(CustomerAccount.phone_norm == phone_norm)
    ).scalar_one_or_none()
    if existing_phone:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "PHONE_EXISTS",
                "message": "An account with this mobile number already exists. Sign in instead.",
            },
        )

    if email_clean:
        existing_email = db.execute(
            select(CustomerAccount).where(CustomerAccount.email == email_clean)
        ).scalar_one_or_none()
        if existing_email:
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "EMAIL_EXISTS",
                    "message": "An account with this email already exists. Sign in instead.",
                },
            )

    customer = CustomerAccount(
        id=new_id("cust"),
        name=name,
        phone=phone,
        phone_norm=phone_norm,
        email=email_clean,
        password_hash=hash_password(payload.password),
        active=True,
    )
    db.add(customer)
    db.flush()

    sess, raw_token = create_customer_session(db, customer)
    now = db_now(db)
    db.commit()

    settings = get_settings()
    set_customer_cookies(response, raw_token, sess.csrf_token, max_age_seconds=settings.track_session_ttl_days * 86400)
    return _customer_auth_payload(customer, sess.csrf_token, now)


@router.post("/auth/login")
def customer_login(
    payload: CustomerLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    verify_origin_if_present(request)
    ip = client_ip_key(request)
    raw_ident = payload.identifier.strip()
    is_email = "@" in raw_ident
    ident_key = raw_ident.lower() if is_email else normalize_phone(raw_ident)

    enforce_rate_limit(db, f"cust_login_ip:{ip}", limit=25, window_seconds=300)
    enforce_rate_limit(db, f"cust_login_id:{ident_key or 'empty'}", limit=12, window_seconds=300)

    customer: CustomerAccount | None = None
    if is_email:
        customer = db.execute(
            select(CustomerAccount).where(CustomerAccount.email == raw_ident.lower())
        ).scalar_one_or_none()
    elif len(ident_key) == 10:
        customer = db.execute(
            select(CustomerAccount).where(CustomerAccount.phone_norm == ident_key)
        ).scalar_one_or_none()

    if not customer or not verify_password(payload.password, customer.password_hash):
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "INVALID_CREDENTIALS",
                "message": "Invalid mobile number/email or password.",
            },
        )

    if not customer.active:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "ACCOUNT_DEACTIVATED", "message": "This customer account is inactive."},
        )

    sess, raw_token = create_customer_session(db, customer)
    now = db_now(db)
    db.commit()

    settings = get_settings()
    set_customer_cookies(response, raw_token, sess.csrf_token, max_age_seconds=settings.track_session_ttl_days * 86400)
    return _customer_auth_payload(customer, sess.csrf_token, now)


@router.get("/auth/me")
def customer_me(
    auth: tuple[CustomerSession, CustomerAccount] = Depends(get_current_customer_session),
    db: Session = Depends(get_db),
):
    sess, customer = auth
    now = db_now(db)
    return _customer_auth_payload(customer, sess.csrf_token, now)


@router.post("/auth/logout")
def customer_logout(request: Request, response: Response, db: Session = Depends(get_db)):
    verify_origin_if_present(request)
    raw_token = request.cookies.get(CUSTOMER_SESSION_COOKIE)
    if raw_token:
        sess = db.execute(
            select(CustomerSession).where(CustomerSession.token_hash == sha256_hex(raw_token))
        ).scalar_one_or_none()
        if sess and sess.revoked_at is None:
            sess.revoked_at = db_now(db)
            db.commit()
    clear_customer_cookies(response)
    return {"ok": True}


@router.get("/bookings")
def customer_list_bookings(
    auth: tuple[CustomerSession, CustomerAccount] = Depends(get_current_customer_session),
    db: Session = Depends(get_db),
):
    sess, customer = auth
    reconcile_expired_rounds(db)
    db.commit()

    rows = db.execute(
        select(Booking)
        .options(
            selectinload(Booking.events),
            selectinload(Booking.receipt),
            selectinload(Booking.payment_reports),
            selectinload(Booking.reschedule_requests),
        )
        .where(Booking.customer_account_id == customer.id)
        .order_by(Booking.created_at.desc())
    ).scalars().all()

    worker_ids = {b.assigned_worker_id for b in rows if b.assigned_worker_id}
    worker_names: dict[str, str] = {}
    if worker_ids:
        worker_names = dict(db.execute(select(Worker.id, Worker.name).where(Worker.id.in_(worker_ids))).all())

    settings = get_company_settings(db)
    now = db_now(db)
    items = []
    for b in rows:
        data = serialize_customer_tracking(b, worker_names.get(b.assigned_worker_id or ""), settings, now)
        data["csrfToken"] = sess.csrf_token
        items.append(data)

    return {
        "bookings": items,
        "csrfToken": sess.csrf_token,
        "serverNow": now.isoformat(),
    }


@router.post("/bookings/{booking_id}/cancel")
def customer_cancel_booking(
    booking_id: str,
    payload: CustomerCancelRequest,
    auth: tuple[CustomerSession, CustomerAccount] = Depends(get_current_customer_session),
    db: Session = Depends(get_db),
):
    _, customer = auth
    owned = db.execute(
        select(Booking.id).where(Booking.id == booking_id, Booking.customer_account_id == customer.id)
    ).scalar_one_or_none()
    if not owned:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Booking not found."})
    return cancel_customer_booking_action(db, booking_id, payload.reason, actor_name=customer.name)


@router.post("/bookings/{booking_id}/reschedule-request")
def customer_reschedule_booking(
    booking_id: str,
    payload: CustomerRescheduleRequest,
    auth: tuple[CustomerSession, CustomerAccount] = Depends(get_current_customer_session),
    db: Session = Depends(get_db),
):
    _, customer = auth
    owned = db.execute(
        select(Booking.id).where(Booking.id == booking_id, Booking.customer_account_id == customer.id)
    ).scalar_one_or_none()
    if not owned:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Booking not found."})
    return reschedule_customer_booking_action(
        db,
        booking_id,
        payload.requestedDate,
        payload.requestedSlotMinutes,
        payload.reason,
        actor_name=customer.name,
    )
