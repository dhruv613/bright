"""Authentication & session endpoints (/api/auth/*)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import get_settings
from app.db import db_now, get_db
from app.models import StaffAccount, StaffSession, Worker
from app.security import (
    STAFF_SESSION_COOKIE,
    clear_staff_cookies,
    client_ip_key,
    create_staff_session,
    enforce_rate_limit,
    get_current_staff_session,
    set_staff_cookies,
    sha256_hex,
    verify_origin_if_present,
    verify_password,
)
from app.time_utils import to_ist_date

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=200)


@router.post("/login")
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    verify_origin_if_present(request)
    email = payload.email.strip().lower()
    ip = client_ip_key(request)
    enforce_rate_limit(db, f"login_ip:{ip}", limit=25, window_seconds=300)
    enforce_rate_limit(db, f"login_email:{email}", limit=12, window_seconds=300)

    account = db.execute(
        select(StaffAccount).where(StaffAccount.email == email)
    ).scalar_one_or_none()
    if not account or not verify_password(payload.password, account.password_hash):
        db.commit()  # persist rate limit increment
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_CREDENTIALS", "message": "Invalid email or password."},
        )
    if not account.active:
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "ACCOUNT_DEACTIVATED", "message": "This account has been deactivated."},
        )

    worker_id: str | None = None
    if account.role == "WORKER":
        worker = db.execute(select(Worker).where(Worker.account_id == account.id)).scalar_one_or_none()
        if not worker or not worker.active:
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "WORKER_INACTIVE", "message": "This worker account is inactive."},
            )
        worker_id = worker.id

    sess, raw_token = create_staff_session(db, account)
    now = db_now(db)
    db.commit()

    settings = get_settings()
    set_staff_cookies(response, raw_token, sess.csrf_token, max_age_seconds=settings.session_ttl_hours * 3600)
    return {
        "user": {
            "id": account.id,
            "email": account.email,
            "name": account.name,
            "phone": account.phone,
            "role": account.role,
            "avatarInitials": account.avatar_initials,
            "workerId": worker_id,
        },
        "csrfToken": sess.csrf_token,
        "serverNow": now.isoformat(),
        "todayIst": to_ist_date(now).isoformat(),
    }


@router.get("/me")
def me(
    auth: tuple[StaffSession, StaffAccount] = Depends(get_current_staff_session),
    db: Session = Depends(get_db),
):
    sess, account = auth
    worker_id: str | None = None
    if account.role == "WORKER":
        w = db.execute(select(Worker).options(selectinload(Worker.area_links)).where(Worker.account_id == account.id)).scalar_one_or_none()
        worker_id = w.id if w else None
    now = db_now(db)
    return {
        "user": {
            "id": account.id,
            "email": account.email,
            "name": account.name,
            "phone": account.phone,
            "role": account.role,
            "avatarInitials": account.avatar_initials,
            "workerId": worker_id,
        },
        "csrfToken": sess.csrf_token,
        "serverNow": now.isoformat(),
        "todayIst": to_ist_date(now).isoformat(),
    }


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
