"""Tests for worker self-registration, Admin approval/rejection, and Email OTP password reset."""
from __future__ import annotations

import os

from app.config import get_settings
from app.routers import auth as auth_router_mod
from tests.conftest import login_client, make_client

ADMIN_EMAIL = "admin@brightcarwash.demo"
ADMIN_PW = os.environ["SEED_ADMIN_PASSWORD"]
WORKER_PW = os.environ["SEED_WORKER_PASSWORD"]


def test_login_distinguishes_unknown_email_and_wrong_password():
    client = make_client()

    r_missing = client.post(
        "/api/auth/login",
        json={"email": "unknown.person@brightcarwash.demo", "password": "SomePassword123"},
    )
    assert r_missing.status_code == 401
    assert r_missing.json()["detail"]["code"] == "EMAIL_NOT_FOUND"

    r_wrong = client.post(
        "/api/auth/login",
        json={"email": "jay@brightcarwash.demo", "password": "WrongPassword999", "portal": "WORKER"},
    )
    assert r_wrong.status_code == 401
    assert r_wrong.json()["detail"]["code"] == "WRONG_PASSWORD"

    # Admin portal errors stay generic without worker registration or OTP wording
    r_admin_missing = client.post(
        "/api/auth/login",
        json={"email": "unknown.admin@brightcarwash.demo", "password": "SomePassword123", "portal": "ADMIN"},
    )
    assert r_admin_missing.status_code == 401
    admin_msg = r_admin_missing.json()["detail"]["message"]
    assert admin_msg == "Invalid admin email or password."
    assert "worker" not in admin_msg.lower() and "register" not in admin_msg.lower() and "otp" not in admin_msg.lower()

    r_admin_wrong = client.post(
        "/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": "WrongPassword999", "portal": "ADMIN"},
    )
    assert r_admin_wrong.status_code == 401
    assert r_admin_wrong.json()["detail"]["message"] == "Invalid admin email or password."


def test_worker_self_registration_pending_approve_and_reject_lifecycle():
    public = make_client()
    admin = make_client()
    login_client(admin, ADMIN_EMAIL, ADMIN_PW)

    # 1. Fetch active service areas via public catalog
    catalog = public.get("/api/public/catalog").json()
    area_ids = [a["id"] for a in catalog["serviceAreas"][:2]]
    assert len(area_ids) >= 1

    # 2. Register new worker -> PENDING, inactive
    reg_email = "meet.patel@brightcarwash.demo"
    reg_pw = "NewWorkerPass#2026"
    r_reg = public.post(
        "/api/auth/register-worker",
        json={
            "name": "Meet Patel",
            "email": reg_email,
            "phone": "+91 98765 11223",
            "password": reg_pw,
            "serviceAreaIds": area_ids,
        },
    )
    assert r_reg.status_code == 201, r_reg.text
    reg_data = r_reg.json()
    assert reg_data["status"] == "PENDING"
    worker_id = reg_data["workerId"]

    # Duplicate pending registration returns 409 REGISTRATION_PENDING
    r_dup = public.post(
        "/api/auth/register-worker",
        json={
            "name": "Meet Patel",
            "email": reg_email,
            "phone": "+91 98765 11223",
            "password": reg_pw,
            "serviceAreaIds": area_ids,
        },
    )
    assert r_dup.status_code == 409
    assert r_dup.json()["detail"]["code"] == "REGISTRATION_PENDING"

    # 3. Pending worker cannot log in yet
    r_pending_login = public.post("/api/auth/login", json={"email": reg_email, "password": reg_pw})
    assert r_pending_login.status_code == 403
    assert r_pending_login.json()["detail"]["code"] == "PENDING_APPROVAL"

    # Admin sees pending worker and notification, and cannot bypass via toggle-active
    workers = admin.get("/api/admin/workers").json()
    pending = next(w for w in workers if w["id"] == worker_id)
    assert pending["approvalStatus"] == "PENDING"
    assert pending["active"] is False
    assert pending["email"] == reg_email

    notifs = admin.get("/api/admin/notifications").json()
    assert any("New worker registration" in n["title"] and "Meet Patel" in n["title"] for n in notifs)

    r_toggle_blocked = admin.post(f"/api/admin/workers/{worker_id}/toggle-active")
    assert r_toggle_blocked.status_code == 400
    assert r_toggle_blocked.json()["detail"]["code"] == "APPROVAL_REQUIRED"

    # 4. Admin approves worker -> worker becomes active and can sign in
    r_approve = admin.post(f"/api/admin/workers/{worker_id}/approve")
    assert r_approve.status_code == 200, r_approve.text
    approved = r_approve.json()
    assert approved["approvalStatus"] == "APPROVED"
    assert approved["active"] is True

    worker_client = make_client()
    auth = login_client(worker_client, reg_email, reg_pw)
    assert auth["user"]["role"] == "WORKER"
    assert auth["user"]["workerId"] == worker_id
    r_profile = worker_client.get("/api/worker/me")
    assert r_profile.status_code == 200
    assert r_profile.json()["email"] == reg_email

    # 5. Second applicant rejected by Admin -> login returns 403 REGISTRATION_REJECTED
    rej_email = "rejected.worker@brightcarwash.demo"
    rej_pw = "AnotherPass#2026"
    r_reg2 = public.post(
        "/api/auth/register-worker",
        json={
            "name": "Rohan Shah",
            "email": rej_email,
            "phone": "+91 98765 99887",
            "password": rej_pw,
            "serviceAreaIds": area_ids,
        },
    )
    assert r_reg2.status_code == 201
    rej_worker_id = r_reg2.json()["workerId"]

    r_reject = admin.post(f"/api/admin/workers/{rej_worker_id}/reject", json={"reason": "Not in Mehsana"})
    assert r_reject.status_code == 200
    assert r_reject.json()["approvalStatus"] == "REJECTED"
    assert r_reject.json()["active"] is False

    r_rej_login = public.post("/api/auth/login", json={"email": rej_email, "password": rej_pw})
    assert r_rej_login.status_code == 403
    assert r_rej_login.json()["detail"]["code"] == "REGISTRATION_REJECTED"


def test_email_otp_unconfigured_and_full_password_reset_flow(monkeypatch):
    client = make_client()

    # 1. Without SMTP credentials configured, OTP request returns 503 EMAIL_NOT_CONFIGURED
    monkeypatch.delenv("SMTP_USER", raising=False)
    monkeypatch.delenv("SMTP_PASS", raising=False)
    get_settings.cache_clear()

    r_unconf = client.post(
        "/api/auth/otp/request",
        json={"email": "jay@brightcarwash.demo", "portal": "WORKER"},
    )
    assert r_unconf.status_code == 503
    assert r_unconf.json()["detail"]["code"] == "EMAIL_NOT_CONFIGURED"

    # 2. Cross-portal isolation: worker portal cannot request OTP for admin email
    r_portal = client.post(
        "/api/auth/otp/request",
        json={"email": ADMIN_EMAIL, "portal": "WORKER"},
    )
    assert r_portal.status_code == 403
    assert r_portal.json()["detail"]["code"] == "WRONG_PORTAL"

    # 3. Configure mocked SMTP delivery and capture generated 6-digit codes
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_USER", "noreply@brightcarwash.demo")
    monkeypatch.setenv("SMTP_PASS", "app-password-placeholder")
    get_settings.cache_clear()

    sent_codes: list[str] = []

    def fake_send_otp(to_email: str, recipient_name: str, otp_code: str, ttl_minutes: int) -> None:
        assert to_email == "jay@brightcarwash.demo"
        assert len(otp_code) == 6 and otp_code.isdigit()
        assert ttl_minutes == 10
        sent_codes.append(otp_code)

    monkeypatch.setattr(auth_router_mod, "send_otp_email", fake_send_otp)

    # Establish an existing active session for Jay to verify OTP reset revokes prior sessions
    old_session_client = make_client()
    login_client(old_session_client, "jay@brightcarwash.demo", WORKER_PW)
    assert old_session_client.get("/api/auth/me").status_code == 200

    # Request OTP #1
    r_req1 = client.post(
        "/api/auth/otp/request",
        json={"email": "jay@brightcarwash.demo", "portal": "WORKER"},
    )
    assert r_req1.status_code == 200, r_req1.text
    assert len(sent_codes) == 1
    first_code = sent_codes[0]

    # Wrong OTP increments attempts and locks on 5th wrong try
    wrong_code = "000000" if first_code != "000000" else "999999"
    for attempt in range(1, 5):
        r_bad = client.post(
            "/api/auth/otp/verify-reset",
            json={
                "email": "jay@brightcarwash.demo",
                "code": wrong_code,
                "newPassword": "ResetPassword#2026",
                "portal": "WORKER",
            },
        )
        assert r_bad.status_code == 400, f"Attempt {attempt} unexpected: {r_bad.status_code} {r_bad.text}"
        assert r_bad.json()["detail"]["code"] == "INVALID_OTP"

    r_lock = client.post(
        "/api/auth/otp/verify-reset",
        json={
            "email": "jay@brightcarwash.demo",
            "code": wrong_code,
            "newPassword": "ResetPassword#2026",
            "portal": "WORKER",
        },
    )
    assert r_lock.status_code == 429
    assert r_lock.json()["detail"]["code"] == "OTP_MAX_ATTEMPTS"

    # Request OTP #2 -> succeeds and invalidates prior OTP
    r_req2 = client.post(
        "/api/auth/otp/request",
        json={"email": "jay@brightcarwash.demo", "portal": "WORKER"},
    )
    assert r_req2.status_code == 200
    assert len(sent_codes) == 2
    second_code = sent_codes[1]

    # Verify OTP #2 + set new password -> signs user in and revokes old session
    new_pw = "BrandNewPass#2026"
    r_verify = client.post(
        "/api/auth/otp/verify-reset",
        json={
            "email": "jay@brightcarwash.demo",
            "code": second_code,
            "newPassword": new_pw,
            "portal": "WORKER",
        },
    )
    assert r_verify.status_code == 200, r_verify.text
    assert r_verify.json()["user"]["email"] == "jay@brightcarwash.demo"
    assert client.get("/api/auth/me").status_code == 200

    # Prior session must be revoked
    assert old_session_client.get("/api/auth/me").status_code == 401

    # Old password fails with WRONG_PASSWORD; new password succeeds
    fresh = make_client()
    r_old = fresh.post("/api/auth/login", json={"email": "jay@brightcarwash.demo", "password": WORKER_PW})
    assert r_old.status_code == 401
    assert r_old.json()["detail"]["code"] == "WRONG_PASSWORD"

    login_client(fresh, "jay@brightcarwash.demo", new_pw)
    get_settings.cache_clear()


def test_admin_and_worker_profile_name_and_avatar_update():
    # Minimal valid 1x1 PNG image (67 bytes)
    valid_png = (
        "data:image/png;base64,"
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
    )

    admin = make_client()
    login_client(admin, ADMIN_EMAIL, ADMIN_PW)

    # 1. Admin updates display name and profile photo
    r_adm = admin.put("/api/auth/profile", json={"name": "Meet Admin", "avatarUrl": valid_png})
    assert r_adm.status_code == 200, r_adm.text
    adm_user = r_adm.json()["user"]
    assert adm_user["name"] == "Meet Admin"
    assert adm_user["avatarInitials"] == "MA"
    assert adm_user["avatarUrl"] == valid_png

    r_adm_me = admin.get("/api/auth/me")
    assert r_adm_me.status_code == 200
    assert r_adm_me.json()["user"]["name"] == "Meet Admin"
    assert r_adm_me.json()["user"]["avatarUrl"] == valid_png

    # 2. Reject unsafe SVG and oversized payloads
    r_svg = admin.put(
        "/api/auth/profile",
        json={"avatarUrl": "data:image/svg+xml;base64,PHN2Zz48c2NyaXB0PmFsZXJ0KDEpPC9zY3JpcHQ+PC9zdmc+"},
    )
    assert r_svg.status_code == 400
    assert r_svg.json()["detail"]["code"] == "INVALID_AVATAR"

    import base64
    oversized_png = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * (310 * 1024)).decode("ascii")
    r_big = admin.put("/api/auth/profile", json={"avatarUrl": oversized_png})
    assert r_big.status_code == 400
    assert r_big.json()["detail"]["code"] == "INVALID_AVATAR"

    # 3. Worker updates display name and profile photo -> reflected in /api/worker/me AND /api/admin/workers
    worker = make_client()
    login_client(worker, "jay@brightcarwash.demo", WORKER_PW)
    r_wrk = worker.put("/api/auth/profile", json={"name": "Jayesh Patel", "avatarUrl": valid_png})
    assert r_wrk.status_code == 200, r_wrk.text
    assert r_wrk.json()["user"]["name"] == "Jayesh Patel"
    assert r_wrk.json()["user"]["avatarInitials"] == "JP"
    assert r_wrk.json()["user"]["avatarUrl"] == valid_png

    r_wme = worker.get("/api/worker/me")
    assert r_wme.status_code == 200
    assert r_wme.json()["name"] == "Jayesh Patel"
    assert r_wme.json()["avatarUrl"] == valid_png

    workers_list = admin.get("/api/admin/workers").json()
    jay = next(w for w in workers_list if w["email"] == "jay@brightcarwash.demo")
    assert jay["name"] == "Jayesh Patel"
    assert jay["avatarUrl"] == valid_png

    # 4. Clearing avatar resets avatarUrl to None
    r_clear = worker.put("/api/auth/profile", json={"avatarUrl": ""})
    assert r_clear.status_code == 200
    assert r_clear.json()["user"]["avatarUrl"] is None
    assert worker.get("/api/worker/me").json()["avatarUrl"] is None
