"""Customer authentication, session isolation, booking login gate & My Bookings tests."""
from __future__ import annotations

import os
from datetime import timedelta

from app.time_utils import today_ist
from tests.conftest import login_client, make_client, register_and_login_customer

ADMIN_EMAIL = "admin@brightcarwash.demo"
ADMIN_PW = os.environ["SEED_ADMIN_PASSWORD"]
WORKER_PW = os.environ["SEED_WORKER_PASSWORD"]


def _future_day(offset: int = 2) -> str:
    return (today_ist() + timedelta(days=offset)).isoformat()


def _booking_payload(slot: int = 600) -> dict:
    return {
        "serviceAreaId": "area_radhanpur",
        "vehicleCategory": "sedan",
        "serviceId": "pkg_inside_out",
        "bookingDate": _future_day(2),
        "slotMinutes": slot,
        "expectedPricePaise": 59900,
        "customerName": "Aarav Patel",
        "customerPhone": "+91 98765 11111",
        "vehicleModel": "Honda City",
        "address": "12 Green Park, Radhanpur Road",
        "pinCode": "384002",
        "hasParkingPermission": True,
        "hasWater": True,
        "hasPower": True,
    }


def test_unauthenticated_booking_blocked():
    anon = make_client()
    r = anon.post("/api/public/bookings", json=_booking_payload())
    assert r.status_code == 401
    assert r.json()["detail"]["code"] == "CUSTOMER_AUTH_REQUIRED"
    assert "+91 99247 27716" in r.json()["detail"]["message"]


def test_customer_signup_login_mobile_and_email_and_logout():
    c = make_client()
    # Invalid Indian mobile (10 digits starting with 1) rejected with 400 INVALID_PHONE
    bad_phone = c.post(
        "/api/customer/auth/register",
        json={"name": "Bad Phone", "phone": "1234567890", "password": "password123"},
    )
    assert bad_phone.status_code == 400
    assert bad_phone.json()["detail"]["code"] == "INVALID_PHONE"

    # Valid signup
    reg = c.post(
        "/api/customer/auth/register",
        json={
            "name": "Aarav Patel",
            "phone": "+91 98765 11111",
            "email": "aarav@example.com",
            "password": "password123",
        },
    )
    assert reg.status_code == 201
    data = reg.json()
    assert data["user"]["name"] == "Aarav Patel"
    assert data["user"]["email"] == "aarav@example.com"
    c.headers["X-CSRF-Token"] = data["csrfToken"]

    # Duplicate phone -> 409
    dup_phone = make_client().post(
        "/api/customer/auth/register",
        json={"name": "Other", "phone": "9876511111", "password": "password123"},
    )
    assert dup_phone.status_code == 409
    assert dup_phone.json()["detail"]["code"] == "PHONE_EXISTS"

    # Duplicate email -> 409
    dup_email = make_client().post(
        "/api/customer/auth/register",
        json={"name": "Other", "phone": "9876522222", "email": "AARAV@example.com", "password": "password123"},
    )
    assert dup_email.status_code == 409
    assert dup_email.json()["detail"]["code"] == "EMAIL_EXISTS"

    # /me succeeds
    me = c.get("/api/customer/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["id"] == data["user"]["id"]

    # Logout revokes session
    out = c.post("/api/customer/auth/logout")
    assert out.status_code == 200
    assert c.get("/api/customer/auth/me").status_code == 401

    # Login by mobile number
    c_mob = make_client()
    l_mob = c_mob.post("/api/customer/auth/login", json={"identifier": "9876511111", "password": "password123"})
    assert l_mob.status_code == 200
    assert l_mob.json()["user"]["id"] == data["user"]["id"]

    # Login by email
    c_mail = make_client()
    l_mail = c_mail.post("/api/customer/auth/login", json={"identifier": "aarav@example.com", "password": "password123"})
    assert l_mail.status_code == 200
    assert l_mail.json()["user"]["id"] == data["user"]["id"]

    # Wrong password -> 401
    bad_pw = make_client().post("/api/customer/auth/login", json={"identifier": "9876511111", "password": "wrong"})
    assert bad_pw.status_code == 401
    assert bad_pw.json()["detail"]["code"] == "INVALID_CREDENTIALS"


def test_customer_and_staff_session_isolation():
    cust = make_client()
    register_and_login_customer(cust, phone="+91 98765 33333", email="iso@example.com")

    # Customer cookie CANNOT access admin or worker endpoints
    assert cust.get("/api/admin/bookings").status_code == 401
    assert cust.get("/api/worker/offers").status_code == 401

    # Staff cookie CANNOT access customer auth endpoint
    admin = make_client()
    login_client(admin, ADMIN_EMAIL, ADMIN_PW)
    assert admin.get("/api/customer/auth/me").status_code == 401


def test_authenticated_customer_books_views_reschedules_and_cancels():
    c1 = make_client()
    register_and_login_customer(c1, phone="+91 98765 44444", email="owner@example.com", name="Owner User")

    created = c1.post("/api/public/bookings", headers={"X-Idempotency-Key": "c1-bk-1"}, json=_booking_payload(600))
    assert created.status_code == 201
    ref = created.json()["reference"]

    # Appears in GET /api/customer/bookings
    my_list = c1.get("/api/customer/bookings")
    assert my_list.status_code == 200
    refs = [b["reference"] for b in my_list.json()["bookings"]]
    assert ref in refs

    # Second customer cannot cancel or reschedule first customer's booking
    c2 = make_client()
    register_and_login_customer(c2, phone="+91 98765 55555", email="other@example.com", name="Other User")
    assert c2.post(f"/api/customer/bookings/{ref}/cancel", json={"reason": "Not mine"}).status_code == 404
    assert (
        c2.post(
            f"/api/customer/bookings/{ref}/reschedule-request",
            json={"requestedDate": _future_day(3), "requestedSlotMinutes": 660, "reason": "Not mine"},
        ).status_code
        == 404
    )

    # Owner can request reschedule and cancel
    rsq = c1.post(
        f"/api/customer/bookings/{ref}/reschedule-request",
        json={"requestedDate": _future_day(3), "requestedSlotMinutes": 660, "reason": "Later please"},
    )
    assert rsq.status_code == 200
    assert rsq.json()["status"] == "PENDING"

    can = c1.post(f"/api/customer/bookings/{ref}/cancel", json={"reason": "Plans changed"})
    assert can.status_code == 200
    assert can.json()["status"] == "CANCELLED"
