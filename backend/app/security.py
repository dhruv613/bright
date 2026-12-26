"""Authentication, Argon2id hashing, CSRF, cookies, rate limiting, and idempotency."""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import uuid
from datetime import datetime, timedelta
from typing import Any

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError, InvalidHashError
from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import db_now, get_db
from app.models import (
    CustomerAccount,
    CustomerSession,
    CustomerTrackingGrant,
    IdempotencyKey,
    RateLimitEntry,
    StaffAccount,
    StaffSession,
    Worker,
)

ph = PasswordHasher()

STAFF_SESSION_COOKIE = "bright_staff_session"
STAFF_CSRF_COOKIE = "bright_csrf"
TRACK_SESSION_COOKIE = "bright_track_session"
TRACK_CSRF_COOKIE = "bright_track_csrf"
CUSTOMER_SESSION_COOKIE = "bright_customer_session"
CUSTOMER_CSRF_COOKIE = "bright_customer_csrf"

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:16]}"


def generate_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def hash_password(plain: str) -> str:
    return ph.hash(plain)


def verify_password(plain: str, password_hash: str) -> bool:
    try:
        return ph.verify(password_hash, plain)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def set_staff_cookies(response: Response, raw_session_token: str, csrf_token: str, max_age_seconds: int) -> None:
    settings = get_settings()
    response.set_cookie(
        key=STAFF_SESSION_COOKIE,
        value=raw_session_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=max_age_seconds,
        path="/",
    )
    response.set_cookie(
        key=STAFF_CSRF_COOKIE,
        value=csrf_token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=max_age_seconds,
        path="/",
    )


def clear_staff_cookies(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(STAFF_SESSION_COOKIE, path="/", samesite="lax", secure=settings.cookie_secure)
    response.delete_cookie(STAFF_CSRF_COOKIE, path="/", samesite="lax", secure=settings.cookie_secure)


def set_track_cookies(response: Response, raw_session_token: str, csrf_token: str, max_age_seconds: int) -> None:
    settings = get_settings()
    response.set_cookie(
        key=TRACK_SESSION_COOKIE,
        value=raw_session_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=max_age_seconds,
        path="/",
    )
    response.set_cookie(
        key=TRACK_CSRF_COOKIE,
        value=csrf_token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=max_age_seconds,
        path="/",
    )


def clear_track_cookies(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(TRACK_SESSION_COOKIE, path="/", samesite="lax", secure=settings.cookie_secure)
    response.delete_cookie(TRACK_CSRF_COOKIE, path="/", samesite="lax", secure=settings.cookie_secure)


def set_customer_cookies(response: Response, raw_session_token: str, csrf_token: str, max_age_seconds: int) -> None:
    settings = get_settings()
    response.set_cookie(
        key=CUSTOMER_SESSION_COOKIE,
        value=raw_session_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=max_age_seconds,
        path="/",
    )
    response.set_cookie(
        key=CUSTOMER_CSRF_COOKIE,
        value=csrf_token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=max_age_seconds,
        path="/",
    )


def clear_customer_cookies(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(CUSTOMER_SESSION_COOKIE, path="/", samesite="lax", secure=settings.cookie_secure)
    response.delete_cookie(CUSTOMER_CSRF_COOKIE, path="/", samesite="lax", secure=settings.cookie_secure)


def create_customer_session(db: Session, customer: CustomerAccount) -> tuple[CustomerSession, str]:
    settings = get_settings()
    now = db_now(db)
    raw_token = generate_token(32)
    csrf_token = generate_token(24)
    session = CustomerSession(
        id=new_id("csess"),
        customer_id=customer.id,
        token_hash=sha256_hex(raw_token),
        csrf_token=csrf_token,
        expires_at=now + timedelta(days=settings.track_session_ttl_days),
    )
    db.add(session)
    db.flush()
    return session, raw_token


def get_current_customer_session(
    request: Request,
    db: Session = Depends(get_db),
) -> tuple[CustomerSession, CustomerAccount]:
    raw_token = request.cookies.get(CUSTOMER_SESSION_COOKIE)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "CUSTOMER_AUTH_REQUIRED",
                "message": "Please sign in to book a wash, or call +91 99247 27716 for Call Booking.",
            },
        )
    token_hash = sha256_hex(raw_token)
    now = db_now(db)
    row = db.execute(
        select(CustomerSession, CustomerAccount)
        .join(CustomerAccount, CustomerSession.customer_id == CustomerAccount.id)
        .where(
            CustomerSession.token_hash == token_hash,
            CustomerSession.revoked_at.is_(None),
            CustomerSession.expires_at > now,
        )
    ).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "CUSTOMER_AUTH_REQUIRED",
                "message": "Your session has expired. Please sign in again to book a wash.",
            },
        )
    sess, customer = row
    if not customer.active:
        sess.revoked_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "ACCOUNT_DEACTIVATED", "message": "This customer account is inactive."},
        )
    verify_csrf_token(request, sess.csrf_token)
    return sess, customer


def verify_origin_if_present(request: Request) -> None:
    origin = request.headers.get("origin")
    if not origin:
        return
    settings = get_settings()
    allowed = set(settings.allowed_origins_list)
    host_origin = f"{request.url.scheme}://{request.url.netloc}"
    allowed.add(host_origin)
    if origin.rstrip("/") not in {o.rstrip("/") for o in allowed}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "INVALID_ORIGIN", "message": "Request origin is not permitted."},
        )


def verify_csrf_token(request: Request, expected_csrf: str) -> None:
    if request.method.upper() in SAFE_METHODS:
        return
    verify_origin_if_present(request)
    provided = request.headers.get("x-csrf-token", "")
    if not provided or not hmac.compare_digest(provided, expected_csrf):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "CSRF_FAILED", "message": "Missing or invalid CSRF token."},
        )


def create_staff_session(db: Session, account: StaffAccount) -> tuple[StaffSession, str]:
    settings = get_settings()
    now = db_now(db)
    raw_token = generate_token(32)
    csrf_token = generate_token(24)
    session = StaffSession(
        id=new_id("sess"),
        account_id=account.id,
        token_hash=sha256_hex(raw_token),
        csrf_token=csrf_token,
        expires_at=now + timedelta(hours=settings.session_ttl_hours),
    )
    db.add(session)
    db.flush()
    return session, raw_token


def revoke_all_sessions_for_account(db: Session, account_id: str, now_ts: datetime | None = None) -> int:
    now = now_ts or db_now(db)
    sessions = db.execute(
        select(StaffSession).where(StaffSession.account_id == account_id, StaffSession.revoked_at.is_(None))
    ).scalars().all()
    for sess in sessions:
        sess.revoked_at = now
    db.flush()
    return len(sessions)


def get_current_staff_session(
    request: Request,
    db: Session = Depends(get_db),
) -> tuple[StaffSession, StaffAccount]:
    raw_token = request.cookies.get(STAFF_SESSION_COOKIE)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHENTICATED", "message": "Authentication required."},
        )
    token_hash = sha256_hex(raw_token)
    now = db_now(db)
    row = db.execute(
        select(StaffSession, StaffAccount)
        .join(StaffAccount, StaffSession.account_id == StaffAccount.id)
        .where(
            StaffSession.token_hash == token_hash,
            StaffSession.revoked_at.is_(None),
            StaffSession.expires_at > now,
        )
    ).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "SESSION_EXPIRED", "message": "Session is invalid or expired."},
        )
    sess, account = row
    if not account.active:
        sess.revoked_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "ACCOUNT_DEACTIVATED", "message": "This account has been deactivated."},
        )
    verify_csrf_token(request, sess.csrf_token)
    return sess, account


def require_admin(
    auth: tuple[StaffSession, StaffAccount] = Depends(get_current_staff_session),
) -> StaffAccount:
    _, account = auth
    if account.role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "Admin access is required."},
        )
    return account


def require_worker(
    auth: tuple[StaffSession, StaffAccount] = Depends(get_current_staff_session),
    db: Session = Depends(get_db),
) -> tuple[StaffAccount, Worker]:
    _, account = auth
    if account.role != "WORKER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "Worker access is required."},
        )
    worker = db.execute(select(Worker).where(Worker.account_id == account.id)).scalar_one_or_none()
    if not worker or not worker.active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "WORKER_INACTIVE", "message": "Worker profile is inactive."},
        )
    return account, worker


def get_current_tracking_grant(
    request: Request,
    db: Session = Depends(get_db),
) -> CustomerTrackingGrant:
    raw_session = request.cookies.get(TRACK_SESSION_COOKIE)
    if not raw_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "TRACKING_AUTH_REQUIRED", "message": "Open your private tracking link to view this booking."},
        )
    digest = sha256_hex(raw_session)
    now = db_now(db)
    grant = db.execute(
        select(CustomerTrackingGrant).where(
            CustomerTrackingGrant.session_token_digest == digest,
            CustomerTrackingGrant.session_expires_at.is_not(None),
            CustomerTrackingGrant.session_expires_at > now,
        )
    ).scalar_one_or_none()
    if not grant:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "TRACKING_SESSION_EXPIRED", "message": "Tracking session expired. Re-open your private link."},
        )
    verify_csrf_token(request, grant.csrf_token)
    return grant


def enforce_rate_limit(db: Session, bucket_key: str, limit: int, window_seconds: int) -> None:
    """PostgreSQL-backed sliding-window rate limiter shared across workers/instances."""
    now = db_now(db)
    expires = now + timedelta(seconds=window_seconds)

    # Periodically purge expired buckets opportunistically without separate cron.
    if secrets.randbelow(25) == 0:
        db.execute(delete(RateLimitEntry).where(RateLimitEntry.expires_at < now))

    existing = db.execute(
        select(RateLimitEntry).where(RateLimitEntry.bucket_key == bucket_key).with_for_update()
    ).scalar_one_or_none()
    if not existing or existing.expires_at <= now:
        if existing:
            existing.window_start = now
            existing.count = 1
            existing.expires_at = expires
        else:
            stmt = (
                pg_insert(RateLimitEntry)
                .values(bucket_key=bucket_key, window_start=now, count=1, expires_at=expires)
                .on_conflict_do_update(
                    index_elements=["bucket_key"],
                    set_={"window_start": now, "count": 1, "expires_at": expires},
                )
            )
            db.execute(stmt)
        db.flush()
        return

    if existing.count >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"code": "RATE_LIMITED", "message": "Too many attempts. Please try again shortly."},
        )
    existing.count += 1
    db.flush()


def client_ip_key(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return (request.client.host if request.client else "unknown")[:64]


def canonical_request_hash(payload: dict[str, Any]) -> str:
    serialized = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)
    return sha256_hex(serialized)


def lookup_idempotency(
    db: Session,
    scope: str,
    actor_key: str,
    idem_key: str | None,
    request_hash: str,
) -> tuple[int, dict] | None:
    if not idem_key:
        return None
    row = db.execute(
        select(IdempotencyKey).where(
            IdempotencyKey.scope == scope,
            IdempotencyKey.actor_key == actor_key,
            IdempotencyKey.idem_key == idem_key,
        )
    ).scalar_one_or_none()
    if not row:
        return None
    if row.request_hash != request_hash:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "IDEMPOTENCY_KEY_REUSED",
                "message": "This request key was already used with different details.",
            },
        )
    return row.status_code, row.response_json


def store_idempotency(
    db: Session,
    scope: str,
    actor_key: str,
    idem_key: str | None,
    request_hash: str,
    status_code: int,
    response_json: dict,
) -> None:
    if not idem_key:
        return
    stmt = (
        pg_insert(IdempotencyKey)
        .values(
            id=new_id("idem"),
            scope=scope,
            actor_key=actor_key,
            idem_key=idem_key,
            request_hash=request_hash,
            status_code=status_code,
            response_json=response_json,
        )
        .on_conflict_do_nothing(constraint="uq_idem_scope_actor_key")
    )
    db.execute(stmt)
    db.flush()
