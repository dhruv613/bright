"""Authentication, worker self-registration, Email OTP password reset & session endpoints (/api/auth/*)."""
from __future__ import annotations

import base64
import binascii
from datetime import timedelta
import hmac
import re
import secrets
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import get_settings
from app.db import db_now, get_db
from app.dispatch import add_notification
from app.email_service import EmailDeliveryError, EmailNotConfiguredError, send_otp_email
from app.models import EmailOtp, ServiceArea, StaffAccount, StaffSession, Worker, WorkerServiceArea
from app.security import (
    STAFF_SESSION_COOKIE,
    clear_staff_cookies,
    client_ip_key,
    create_staff_session,
    enforce_rate_limit,
    get_current_staff_session,
    hash_password,
    new_id,
    revoke_all_sessions_for_account,
    set_staff_cookies,
    sha256_hex,
    verify_origin_if_present,
    verify_password,
)
from app.time_utils import normalize_phone, to_ist_date

router = APIRouter(prefix="/api/auth", tags=["auth"])

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
AVATAR_DATA_URL_RE = re.compile(r"^data:image/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$")
MAX_AVATAR_BYTES = 300 * 1024
AVATAR_COLORS = ("#FFC107", "#00679F", "#0F764D", "#7C3AED", "#B93A22", "#0891B2")
OTP_MAX_ATTEMPTS = 5


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=200)
    portal: Literal["WORKER", "ADMIN"] | None = None


class WorkerRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    phone: str = Field(..., min_length=10, max_length=24)
    password: str = Field(..., min_length=8, max_length=200)
    roleLabel: str = Field(default="Doorstep Wash Specialist", min_length=2, max_length=120)
    shiftStartMinutes: int = Field(default=480, ge=0, le=1439)
    shiftEndMinutes: int = Field(default=1080, ge=1, le=1440)
    serviceAreaIds: list[str] = Field(default_factory=list)


class OtpRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    portal: Literal["WORKER", "ADMIN"] | None = None


class OtpVerifyResetRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    code: str = Field(..., min_length=4, max_length=12)
    newPassword: str = Field(..., min_length=8, max_length=200)
    portal: Literal["WORKER", "ADMIN"] | None = None


class UpdateProfileRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    avatarUrl: str | None = None


def _validate_avatar_data_url(raw: str) -> str:
    match = AVATAR_DATA_URL_RE.match(raw)
    if not match:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_AVATAR", "message": "Upload a valid JPG, PNG, or WebP image under 300 KB."},
        )
    mime = "jpeg" if match.group(1) == "jpg" else match.group(1)
    clean_b64 = re.sub(r"\s+", "", match.group(2))
    try:
        decoded = base64.b64decode(clean_b64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_AVATAR", "message": "Upload a valid JPG, PNG, or WebP image under 300 KB."},
        ) from exc

    if len(decoded) < 1 or len(decoded) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_AVATAR", "message": "Profile photo must be a JPG, PNG, or WebP under 300 KB."},
        )

    valid_magic = (
        (mime == "jpeg" and decoded.startswith(b"\xff\xd8\xff"))
        or (mime == "png" and decoded.startswith(b"\x89PNG\r\n\x1a\n"))
        or (mime == "webp" and len(decoded) >= 12 and decoded[:4] == b"RIFF" and decoded[8:12] == b"WEBP")
    )
    if not valid_magic:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_AVATAR", "message": "Upload a valid JPG, PNG, or WebP image under 300 KB."},
        )
    return f"data:image/{mime};base64,{clean_b64}"


def _compute_initials(full_name: str) -> str:
    parts = [p for p in full_name.strip().split() if p]
    if len(parts) >= 2:
        return f"{parts[0][0]}{parts[1][0]}".upper()[:4]
    cleaned = "".join(ch for ch in full_name.strip() if ch.isalnum())
    return (cleaned[:2] or "WK").upper()


def _validate_account_status_for_auth(
    db: Session,
    account: StaffAccount,
    portal: Literal["WORKER", "ADMIN"] | None = None,
) -> str | None:
    """Validate portal role, worker approval status, and active state. Returns worker_id if WORKER."""
    if portal and account.role != portal:
        db.commit()
        other = "Admin" if account.role == "ADMIN" else "Worker"
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "WRONG_PORTAL", "message": f"This account belongs to the {other} portal."},
        )

    worker_id: str | None = None
    if account.role == "WORKER":
        worker = db.execute(select(Worker).where(Worker.account_id == account.id)).scalar_one_or_none()
        if worker and worker.approval_status == "PENDING":
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "PENDING_APPROVAL",
                    "message": "Your worker registration is pending Admin approval. You can sign in once approved.",
                },
            )
        if worker and worker.approval_status == "REJECTED":
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "REGISTRATION_REJECTED",
                    "message": "Your worker registration was not approved. Please contact BRIGHT operations.",
                },
            )
        if not account.active:
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "ACCOUNT_DEACTIVATED", "message": "This account has been deactivated."},
            )
        if not worker or not worker.active:
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "WORKER_INACTIVE", "message": "This worker account is inactive."},
            )
        worker_id = worker.id
    elif not account.active:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "ACCOUNT_DEACTIVATED", "message": "This account has been deactivated."},
        )

    return worker_id


def _auth_response_payload(account: StaffAccount, worker_id: str | None, csrf_token: str, now) -> dict:
    return {
        "user": {
            "id": account.id,
            "email": account.email,
            "name": account.name,
            "phone": account.phone,
            "role": account.role,
            "avatarInitials": account.avatar_initials,
            "avatarUrl": account.avatar_url,
            "workerId": worker_id,
        },
        "csrfToken": csrf_token,
        "serverNow": now.isoformat(),
        "todayIst": to_ist_date(now).isoformat(),
    }


@router.post("/login")
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    verify_origin_if_present(request)
    email = payload.email.strip().lower()
    ip = client_ip_key(request)
    enforce_rate_limit(db, f"login_ip:{ip}", limit=25, window_seconds=300)
    enforce_rate_limit(db, f"login_email:{email}", limit=12, window_seconds=300)

    account = db.execute(select(StaffAccount).where(StaffAccount.email == email)).scalar_one_or_none()
    if not account:
        db.commit()  # persist rate limit increment
        msg = (
            "Invalid admin email or password."
            if payload.portal == "ADMIN"
            else "No worker account found with this email address. New worker? Register below."
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "EMAIL_NOT_FOUND",
                "message": msg,
            },
        )
    if not verify_password(payload.password, account.password_hash):
        db.commit()  # persist rate limit increment
        msg = (
            "Invalid admin email or password."
            if payload.portal == "ADMIN"
            else "Incorrect password. Try again or verify your email with an OTP to reset your password."
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "WRONG_PASSWORD",
                "message": msg,
            },
        )

    worker_id = _validate_account_status_for_auth(db, account, portal=payload.portal)

    sess, raw_token = create_staff_session(db, account)
    now = db_now(db)
    db.commit()

    settings = get_settings()
    set_staff_cookies(response, raw_token, sess.csrf_token, max_age_seconds=settings.session_ttl_hours * 3600)
    return _auth_response_payload(account, worker_id, sess.csrf_token, now)


@router.post("/register-worker", status_code=status.HTTP_201_CREATED)
def register_worker(payload: WorkerRegisterRequest, request: Request, db: Session = Depends(get_db)):
    verify_origin_if_present(request)
    email = payload.email.strip().lower()
    name = payload.name.strip()
    phone = payload.phone.strip()
    ip = client_ip_key(request)

    enforce_rate_limit(db, f"register_ip:{ip}", limit=10, window_seconds=900)
    enforce_rate_limit(db, f"register_email:{email}", limit=5, window_seconds=900)

    if not EMAIL_REGEX.match(email):
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_EMAIL", "message": "Enter a valid email address."},
        )
    if len(normalize_phone(phone)) < 10:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_PHONE", "message": "Enter a valid 10-digit mobile number."},
        )
    if payload.shiftEndMinutes <= payload.shiftStartMinutes:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_SHIFT", "message": "Shift end must be after shift start."},
        )

    existing_acc = db.execute(select(StaffAccount).where(StaffAccount.email == email)).scalar_one_or_none()
    if existing_acc:
        existing_worker = db.execute(select(Worker).where(Worker.account_id == existing_acc.id)).scalar_one_or_none()
        db.commit()
        if existing_worker and existing_worker.approval_status == "PENDING":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "REGISTRATION_PENDING",
                    "message": "A registration with this email is already pending Admin approval.",
                },
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "EMAIL_EXISTS",
                "message": "An account with this email already exists. Sign in or reset your password via Email OTP.",
            },
        )

    now = db_now(db)
    initials = _compute_initials(name)
    color = AVATAR_COLORS[secrets.randbelow(len(AVATAR_COLORS))]

    acc = StaffAccount(
        id=new_id("acc"),
        email=email,
        phone=phone,
        name=name,
        role="WORKER",
        password_hash=hash_password(payload.password),
        active=False,
        avatar_initials=initials,
    )
    db.add(acc)
    db.flush()

    worker = Worker(
        id=new_id("wrk"),
        account_id=acc.id,
        name=name,
        phone=phone,
        role_label=payload.roleLabel.strip() or "Doorstep Wash Specialist",
        avatar_initials=initials,
        avatar_color=color,
        shift_start_minutes=payload.shiftStartMinutes,
        shift_end_minutes=payload.shiftEndMinutes,
        active=False,
        approval_status="PENDING",
        joined_date=to_ist_date(now),
    )
    db.add(worker)
    db.flush()

    if payload.serviceAreaIds:
        active_areas = db.execute(select(ServiceArea).where(ServiceArea.active.is_(True))).scalars().all()
        id_set = {a.id for a in active_areas}
        name_to_id = {a.name: a.id for a in active_areas}
        added: set[str] = set()
        for item in payload.serviceAreaIds:
            aid = item if item in id_set else name_to_id.get(item)
            if aid and aid not in added:
                db.add(WorkerServiceArea(worker_id=worker.id, service_area_id=aid))
                added.add(aid)

    add_notification(
        db,
        "ADMIN",
        f"New worker registration · {name}",
        f"{email} ({phone}) applied to join. Review and approve in Workers.",
        "WORKER",
        "warning",
    )
    db.commit()

    return {
        "ok": True,
        "status": "PENDING",
        "workerId": worker.id,
        "email": email,
        "message": "Registration submitted! An admin will review and approve your account before you can sign in.",
    }


@router.post("/otp/request")
def request_email_otp(payload: OtpRequest, request: Request, db: Session = Depends(get_db)):
    verify_origin_if_present(request)
    email = payload.email.strip().lower()
    ip = client_ip_key(request)

    enforce_rate_limit(db, f"otp_req_ip:{ip}", limit=10, window_seconds=600)
    enforce_rate_limit(db, f"otp_req_email:{email}", limit=4, window_seconds=600)

    account = db.execute(select(StaffAccount).where(StaffAccount.email == email)).scalar_one_or_none()
    if not account:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": "EMAIL_NOT_FOUND",
                "message": "No account found with this email address. New worker? Register instead.",
            },
        )

    _validate_account_status_for_auth(db, account, portal=payload.portal)

    settings = get_settings()
    if not settings.smtp_configured:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "EMAIL_NOT_CONFIGURED",
                "message": "Email OTP service is not configured yet. Please ask your admin to configure Gmail SMTP settings on the server.",
            },
        )

    now = db_now(db)
    prior_otps = db.execute(
        select(EmailOtp)
        .where(
            EmailOtp.account_id == account.id,
            EmailOtp.purpose == "PASSWORD_RESET",
            EmailOtp.consumed_at.is_(None),
        )
        .with_for_update()
    ).scalars().all()
    for prior in prior_otps:
        prior.consumed_at = now

    otp_id = new_id("otp")
    code = f"{secrets.randbelow(1_000_000):06d}"
    otp_row = EmailOtp(
        id=otp_id,
        account_id=account.id,
        email=account.email,
        purpose="PASSWORD_RESET",
        code_hash=sha256_hex(f"{otp_id}:{code}"),
        attempts=0,
        expires_at=now + timedelta(minutes=settings.otp_ttl_minutes),
    )
    db.add(otp_row)
    db.flush()

    try:
        send_otp_email(account.email, account.name, code, settings.otp_ttl_minutes)
    except EmailNotConfiguredError as exc:
        db.delete(otp_row)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "EMAIL_NOT_CONFIGURED", "message": str(exc)},
        ) from exc
    except EmailDeliveryError as exc:
        db.delete(otp_row)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={"code": "EMAIL_DELIVERY_FAILED", "message": str(exc)},
        ) from exc

    db.commit()
    return {
        "ok": True,
        "email": account.email,
        "expiresInMinutes": settings.otp_ttl_minutes,
        "message": f"A 6-digit verification code has been sent to {account.email}.",
    }


@router.post("/otp/verify-reset")
def verify_email_otp_and_reset(
    payload: OtpVerifyResetRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    verify_origin_if_present(request)
    email = payload.email.strip().lower()
    clean_code = "".join(ch for ch in payload.code.strip() if ch.isdigit())
    ip = client_ip_key(request)

    enforce_rate_limit(db, f"otp_verify_ip:{ip}", limit=20, window_seconds=600)
    enforce_rate_limit(db, f"otp_verify_email:{email}", limit=10, window_seconds=600)

    if len(clean_code) != 6:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_OTP_FORMAT", "message": "Enter the 6-digit verification code sent to your email."},
        )

    account = db.execute(select(StaffAccount).where(StaffAccount.email == email)).scalar_one_or_none()
    if not account:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "EMAIL_NOT_FOUND", "message": "No account found with this email address."},
        )

    worker_id = _validate_account_status_for_auth(db, account, portal=payload.portal)

    now = db_now(db)
    otp_row = db.execute(
        select(EmailOtp)
        .where(
            EmailOtp.account_id == account.id,
            EmailOtp.purpose == "PASSWORD_RESET",
            EmailOtp.consumed_at.is_(None),
        )
        .order_by(EmailOtp.created_at.desc())
        .limit(1)
        .with_for_update()
    ).scalar_one_or_none()

    if not otp_row or otp_row.expires_at <= now:
        if otp_row:
            otp_row.consumed_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "OTP_EXPIRED", "message": "Verification code has expired. Please request a new code."},
        )

    if otp_row.attempts >= OTP_MAX_ATTEMPTS:
        otp_row.consumed_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "OTP_MAX_ATTEMPTS",
                "message": "Too many incorrect codes. Please request a new verification code.",
            },
        )

    expected_hash = sha256_hex(f"{otp_row.id}:{clean_code}")
    if not hmac.compare_digest(expected_hash, otp_row.code_hash):
        otp_row.attempts += 1
        remaining = max(0, OTP_MAX_ATTEMPTS - otp_row.attempts)
        if otp_row.attempts >= OTP_MAX_ATTEMPTS:
            otp_row.consumed_at = now
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "code": "OTP_MAX_ATTEMPTS",
                    "message": "Too many incorrect codes. Please request a new verification code.",
                },
            )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_OTP",
                "message": f"Invalid verification code. {remaining} attempt(s) remaining.",
            },
        )

    otp_row.consumed_at = now
    account.password_hash = hash_password(payload.newPassword)
    revoke_all_sessions_for_account(db, account.id, now_ts=now)
    sess, raw_token = create_staff_session(db, account)
    db.commit()

    settings = get_settings()
    set_staff_cookies(response, raw_token, sess.csrf_token, max_age_seconds=settings.session_ttl_hours * 3600)
    return _auth_response_payload(account, worker_id, sess.csrf_token, now)


@router.get("/me")
def me(
    auth: tuple[StaffSession, StaffAccount] = Depends(get_current_staff_session),
    db: Session = Depends(get_db),
):
    sess, account = auth
    worker_id: str | None = None
    if account.role == "WORKER":
        w = db.execute(
            select(Worker).options(selectinload(Worker.area_links)).where(Worker.account_id == account.id)
        ).scalar_one_or_none()
        worker_id = w.id if w else None
    now = db_now(db)
    return _auth_response_payload(account, worker_id, sess.csrf_token, now)


@router.put("/profile")
def update_profile(
    payload: UpdateProfileRequest,
    auth: tuple[StaffSession, StaffAccount] = Depends(get_current_staff_session),
    db: Session = Depends(get_db),
):
    sess, account = auth
    worker: Worker | None = None
    if account.role == "WORKER":
        worker = db.execute(select(Worker).where(Worker.account_id == account.id)).scalar_one_or_none()

    if payload.name is not None:
        clean_name = payload.name.strip()
        if len(clean_name) < 2:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "INVALID_NAME", "message": "Name must be at least 2 characters."},
            )
        account.name = clean_name
        account.avatar_initials = _compute_initials(clean_name)
        if worker:
            worker.name = clean_name
            worker.avatar_initials = account.avatar_initials

    if "avatarUrl" in payload.model_fields_set:
        if payload.avatarUrl is None or payload.avatarUrl.strip() == "":
            account.avatar_url = None
        else:
            account.avatar_url = _validate_avatar_data_url(payload.avatarUrl.strip())

    now = db_now(db)
    db.commit()
    return _auth_response_payload(account, worker.id if worker else None, sess.csrf_token, now)


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    verify_origin_if_present(request)
    raw_token = request.cookies.get(STAFF_SESSION_COOKIE)
    if raw_token:
        sess = db.execute(
            select(StaffSession).where(StaffSession.token_hash == sha256_hex(raw_token))
        ).scalar_one_or_none()
        if sess and sess.revoked_at is None:
            sess.revoked_at = db_now(db)
            db.commit()
    clear_staff_cookies(response)
    return {"ok": True}
