"""Comprehensive PostgreSQL integration & concurrency tests for BRIGHT."""
from __future__ import annotations

import os
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import engine
from app.models import (
    Booking,
    BookingEvent,
    DispatchInvitation,
    DispatchRound,
    PaymentReceipt,
    StaffAccount,
    Worker,
    WorkerLeave,
    WorkerReservation,
)
from app.reports import sanitize_csv_cell
from app.time_utils import IST, ist_date_slot_to_utc, today_ist
from tests.conftest import login_client, make_client, register_and_login_customer

ADMIN_EMAIL = "admin@brightcarwash.demo"
ADMIN_PW = os.environ["SEED_ADMIN_PASSWORD"]
WORKER_PW = os.environ["SEED_WORKER_PASSWORD"]


def _future_day(offset: int = 2) -> str:
    return (today_ist() + timedelta(days=offset)).isoformat()


def _create_sedan_booking(
    client: TestClient,
    booking_date: str | None = None,
    slot: int = 600,
    idem: str = "idem-1",
    area_id: str = "area_radhanpur",
    expected_paise: int = 59900,
    customer_phone: str = "+91 98765 43210",
    customer_email: str | None = "cust@example.com",
):
    if not client.cookies.get("bright_customer_session"):
        register_and_login_customer(client, phone=customer_phone, email=customer_email)
    bdate = booking_date or _future_day(2)
    return client.post(
        "/api/public/bookings",
        headers={"X-Idempotency-Key": idem},
        json={
            "serviceAreaId": area_id,
            "vehicleCategory": "sedan",
            "serviceId": "pkg_inside_out",
            "bookingDate": bdate,
            "slotMinutes": slot,
            "expectedPricePaise": expected_paise,
            "customerName": "Test Customer",
            "customerPhone": customer_phone,
            "vehicleModel": "Honda City",
            "address": "101 Secret Residency, Radhanpur Road",
            "pinCode": "384002",
            "landmark": "Near Private Gate",
            "accessNotes": "Confidential intercom 44",
            "hasParkingPermission": True,
            "hasWater": True,
            "hasPower": False,
        },
    )


def test_health_and_unknown_api_route():
    c = make_client()
    r = c.get("/api/health")
    assert r.status_code == 200
    assert r.json()["database"] == "bright_test"

    miss = c.get("/api/does-not-exist")
    assert miss.status_code == 404
    assert miss.json()["detail"]["code"] == "API_ROUTE_NOT_FOUND"


def test_public_booking_idempotency_quote_past_and_area():
    c = make_client()
    r1 = _create_sedan_booking(c, idem="dup-key-99")
    r2 = _create_sedan_booking(c, idem="dup-key-99")
    assert r1.status_code == 201
    assert r2.status_code == 201
    assert r1.json()["reference"] == r2.json()["reference"]
    assert r1.json()["pricePaise"] == 59900

    # Manipulated quote rejected
    tampered = _create_sedan_booking(c, idem="tamper-1", expected_paise=100)
    assert tampered.status_code == 409
    assert tampered.json()["detail"]["code"] == "QUOTE_CHANGED"

    # Past date rejected
    past = _create_sedan_booking(c, booking_date=(today_ist() - timedelta(days=1)).isoformat(), idem="past-1")
    assert past.status_code == 400
    assert past.json()["detail"]["code"] == "INVALID_DATE"

    # Inactive / out-of-area rejected
    ooa = _create_sedan_booking(c, area_id="area_highway", idem="ooa-1")
    assert ooa.status_code == 400
    assert ooa.json()["detail"]["code"] == "OUT_OF_AREA"


def test_concurrent_last_slot_booking_race():
    # On booking date = today + 1, Chirag is on leave and seeded BR-1054 occupies 1 worker
    # (10:00 AM–12:20 PM), leaving 2 free workers out of Jay/Kunal/Ravi.
    bdate = today_ist() + timedelta(days=1)

    # First booking takes 1 of the 2 remaining slots -> 201
    first = _create_sedan_booking(make_client(), booking_date=bdate.isoformat(), slot=600, idem="fill-1")
    assert first.status_code == 201

    # Now exactly 1 slot remains -> race 2 concurrent submissions: 1 wins (201), 1 gets 409 w/ alternatives
    def submit(i: int):
        c = make_client()
        return _create_sedan_booking(
            c,
            booking_date=bdate.isoformat(),
            slot=600,
            idem=f"race-{i}",
            customer_phone=f"+91 98765 4321{i}",
            customer_email=f"race{i}@example.com",
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(submit, [1, 2]))
    codes = sorted(r.status_code for r in responses)
    assert codes == [201, 409], f"Expected [201, 409], got {codes}: {[r.text for r in responses]}"
    loser = next(r for r in responses if r.status_code == 409)
    assert loser.json()["detail"]["code"] == "SLOT_FULL"
    assert isinstance(loser.json()["detail"].get("alternatives"), list)


def test_shared_dispatch_redaction_decline_and_concurrent_accept_race():
    cust = make_client()
    b_resp = _create_sedan_booking(cust, slot=660, idem="race-main")
    assert b_resp.status_code == 201
    bid = b_resp.json()["reference"]

    admin = make_client()
    login_client(admin, ADMIN_EMAIL, ADMIN_PW)

    # Broadcast shared round (Jay, Kunal, Ravi, Chirag are all eligible on today+2 at 11:00 AM)
    bcast = admin.post(f"/api/admin/bookings/{bid}/dispatch/broadcast", json={"workerIds": ["wrk_jay", "wrk_kunal", "wrk_ravi"]})
    assert bcast.status_code == 200
    assert bcast.json()["status"] == "OFFERED"
    assert bcast.json()["activeRound"]["recipientCount"] == 3

    # Log in workers A (Jay), B (Kunal), C (Ravi)
    wa, wb, wc = make_client(), make_client(), make_client()
    login_client(wa, "jay@brightcarwash.demo", WORKER_PW)
    login_client(wb, "kunal@brightcarwash.demo", WORKER_PW)
    login_client(wc, "ravi@brightcarwash.demo", WORKER_PW)

    # Verify REDACTED offer payload has ZERO private customer info
    offers_a = wa.get("/api/worker/offers").json()["offers"]
    off_a = next(o for o in offers_a if o["locality"] == "Radhanpur Road" and o["slotMinutes"] == 660)
    raw_str = str(off_a)
    for secret in ("Test Customer", "98765", "Secret Residency", "Honda City", "intercom", "Private Gate"):
        assert secret not in raw_str, f"Leaked private field '{secret}' in worker offer!"

    offers_b = wb.get("/api/worker/offers").json()["offers"]
    offers_c = wc.get("/api/worker/offers").json()["offers"]
    off_b = next(o for o in offers_b if o["roundId"] == off_a["roundId"])
    off_c = next(o for o in offers_c if o["roundId"] == off_a["roundId"])

    # Worker A declines -> booking stays OFFERED, B & C still open
    dec = wa.post(f"/api/worker/offers/{off_a['invitationId']}/decline", json={"reason": "Scheduling conflict"})
    assert dec.status_code == 200
    assert dec.json()["roundClosed"] is False

    # Workers B and C RACE concurrently to accept!
    def accept_worker(email: str, inv_id: str):
        client = make_client()
        login_client(client, email, WORKER_PW)
        return client.post(f"/api/worker/offers/{inv_id}/accept", headers={"X-Idempotency-Key": f"acc-{inv_id}"})

    with ThreadPoolExecutor(max_workers=2) as pool:
        res_b, res_c = list(pool.map(lambda args: accept_worker(*args), [
            ("kunal@brightcarwash.demo", off_b["invitationId"]),
            ("ravi@brightcarwash.demo", off_c["invitationId"]),
        ]))

    codes = sorted([res_b.status_code, res_c.status_code])
    assert codes == [200, 409], f"Expected [200, 409], got {[res_b.status_code, res_c.status_code]}: {res_b.text} | {res_c.text}"

    loser = res_b if res_b.status_code == 409 else res_c
    winner = res_b if res_b.status_code == 200 else res_c
    loser_client = wb if loser is res_b else wc
    assert loser.json()["detail"]["code"] == "ALREADY_CLAIMED"
    assert "Secret Residency" not in loser.text
    assert "Test Customer" not in loser.text
    assert "Kunal" not in loser.text and "Ravi" not in loser.text
    assert winner.json()["customerName"] == "Test Customer"

    # Loser & Decliner cannot read winner's job detail
    assert wa.get(f"/api/worker/jobs/{bid}").status_code == 403
    assert loser_client.get(f"/api/worker/jobs/{bid}").status_code == 403

    # Verify DB invariants: 1 active reservation, 1 CONFIRMED event, A's DECLINED preserved, loser TAKEN_BY_OTHER
    with Session(engine) as db:
        res_count = db.execute(select(func.count()).select_from(WorkerReservation).where(WorkerReservation.booking_id == bid, WorkerReservation.active.is_(True))).scalar_one()
        conf_events = db.execute(select(func.count()).select_from(BookingEvent).where(BookingEvent.booking_id == bid, BookingEvent.new_state == "CONFIRMED")).scalar_one()
        outcomes = dict(db.execute(select(DispatchInvitation.worker_id, DispatchInvitation.outcome).where(DispatchInvitation.booking_id == bid)).all())
        assert res_count == 1
        assert conf_events == 1
        assert outcomes["wrk_jay"] == "DECLINED"
        assert sorted(outcomes.values()) == ["ACCEPTED", "DECLINED", "TAKEN_BY_OTHER"]


def test_full_lifecycle_checklist_issue_payment_and_reconciliation():
    cust = make_client()
    b_resp = _create_sedan_booking(cust, slot=660, idem="life-1")
    bid = b_resp.json()["reference"]
    track_token = b_resp.json()["trackingToken"]

    # Stranger cannot track without valid token exchange
    stranger = make_client()
    assert stranger.get("/api/track/me").status_code == 401
    assert stranger.post("/api/track/exchange", json={"token": "fake-" + ("x" * 30)}).status_code == 404

    # Customer exchanges token & verifies safe view
    ex = cust.post("/api/track/exchange", json={"token": track_token})
    assert ex.status_code == 200
    cust.headers["X-CSRF-Token"] = ex.json()["csrfToken"]
    t_view = cust.get("/api/track/me").json()
    assert t_view["status"] == "REQUESTED"
    assert t_view["workerFirstName"] is None

    # Admin broadcasts to Jay only
    admin = make_client()
    login_client(admin, ADMIN_EMAIL, ADMIN_PW)
    assert admin.post(f"/api/admin/bookings/{bid}/dispatch/broadcast", json={"workerIds": ["wrk_jay"]}).status_code == 200

    wj = make_client()
    login_client(wj, "jay@brightcarwash.demo", WORKER_PW)
    # Worker denied admin routes & CSV export
    assert wj.get("/api/admin/bookings").status_code == 403
    assert wj.get(f"/api/admin/reports/daily/csv?date={today_ist().isoformat()}").status_code == 403

    off = next(o for o in wj.get("/api/worker/offers").json()["offers"] if o["locality"] == "Radhanpur Road" and o["slotMinutes"] == 660)
    acc = wj.post(f"/api/worker/offers/{off['invitationId']}/accept")
    assert acc.status_code == 200

    # Customer sees worker FIRST name only
    t_conf = cust.get("/api/track/me").json()
    assert t_conf["status"] == "CONFIRMED"
    assert t_conf["workerFirstName"] == "Jay"
    assert "Patel" not in str(t_conf)

    # Progress: Travel -> Start -> Issue -> Resolve -> Incomplete finish blocked -> Checklist -> Finish
    assert wj.post(f"/api/worker/jobs/{bid}/travel").status_code == 200
    assert cust.get("/api/track/me").json()["status"] == "EN_ROUTE"
    assert wj.post(f"/api/worker/jobs/{bid}/start").status_code == 200

    iss = wj.post(f"/api/worker/jobs/{bid}/issues", json={"type": "MISSING_UTILITIES", "note": "Need water tap"})
    assert iss.status_code == 201
    assert admin.post(f"/api/admin/bookings/{bid}/issue/resolve").status_code == 200

    # Incomplete checklist MUST block completion
    bad_fin = wj.post(f"/api/worker/jobs/{bid}/finish", json={"serviceNotes": "Trying early"})
    assert bad_fin.status_code == 400
    assert bad_fin.json()["detail"]["code"] == "CHECKLIST_INCOMPLETE"

    # Complete all 4 checklist items
    for key in ("exterior_wash", "cabin_vacuum", "floor_mats", "dashboard_console"):
        assert wj.put(f"/api/worker/jobs/{bid}/checklist/{key}", json={"completed": True}).status_code == 200

    fin = wj.post(f"/api/worker/jobs/{bid}/finish", json={"serviceNotes": "Done cleanly"})
    assert fin.status_code == 200
    assert fin.json()["status"] == "COMPLETED"
    assert fin.json()["paymentStatus"] == "UNPAID"

    # Duplicate completion rejected
    assert wj.post(f"/api/worker/jobs/{bid}/finish", json={"serviceNotes": "Again"}).status_code == 409

    # Post-completion job view MUST redact customer contact details
    after_job = wj.get(f"/api/worker/jobs/{bid}").json()
    assert after_job["redacted"] is True
    assert "customerPhone" not in after_job
    assert "address" not in after_job

    # Worker reports UPI (PENDING_REVIEW) — today's confirmed receipts must stay UNCHANGED!
    today_str = today_ist().isoformat()
    tomorrow_str = (today_ist() + timedelta(days=1)).isoformat()
    rep_before = admin.get(f"/api/admin/reports/daily?date={today_str}").json()

    pay_rep = wj.post(f"/api/worker/jobs/{bid}/payment-report", json={"method": "UPI", "note": "Ref 123"})
    assert pay_rep.status_code == 201
    # Duplicate report rejected
    assert wj.post(f"/api/worker/jobs/{bid}/payment-report", json={"method": "UPI"}).status_code == 409

    rep_mid = admin.get(f"/api/admin/reports/daily?date={today_str}").json()
    assert rep_mid["money"]["completedServiceValuePaise"] == rep_before["money"]["completedServiceValuePaise"]
    assert rep_mid["money"]["totalCollectedPaise"] == rep_before["money"]["totalCollectedPaise"]

    # Admin confirms receipt dated TOMORROW
    conf = admin.post(f"/api/admin/bookings/{bid}/payments/confirm", json={
        "method": "UPI",
        "collectorWorkerId": "wrk_jay",
        "collectedDateIst": tomorrow_str,
        "note": "Verified next day",
    })
    assert conf.status_code == 200
    # Duplicate confirmation rejected
    assert admin.post(f"/api/admin/bookings/{bid}/payments/confirm", json={"method": "UPI"}).status_code == 409

    rep_today = admin.get(f"/api/admin/reports/daily?date={today_str}").json()
    rep_tomorrow = admin.get(f"/api/admin/reports/daily?date={tomorrow_str}").json()
    assert rep_today["money"]["totalCollectedPaise"] == rep_before["money"]["totalCollectedPaise"]
    assert rep_today["money"]["outstandingAsOfEndPaise"] == rep_before["money"]["outstandingAsOfEndPaise"]
    assert rep_tomorrow["money"]["upiReceivedPaise"] == 59900
    assert rep_tomorrow["money"]["totalCollectedPaise"] == 59900

    # Check CSV formula neutralization
    assert sanitize_csv_cell("=SUM(A1:A2)") == "'=SUM(A1:A2)"
    assert sanitize_csv_cell("+919876543210") == "'+919876543210"
    csv_resp = admin.get(f"/api/admin/reports/daily/csv?date={tomorrow_str}")
    assert csv_resp.status_code == 200
    assert "599" in csv_resp.text


def test_expiry_all_declined_withdraw_reassignment_and_deactivation():
    admin = make_client()
    login_client(admin, ADMIN_EMAIL, ADMIN_PW)
    cust = make_client()
    bid = _create_sedan_booking(cust, slot=780, idem="edge-1").json()["reference"]

    # Broadcast to Jay & Kunal, then force expiry in DB time and verify accept returns 409 EXPIRED
    assert admin.post(f"/api/admin/bookings/{bid}/dispatch/broadcast", json={"workerIds": ["wrk_jay", "wrk_kunal"]}).status_code == 200
    with Session(engine) as db:
        rnd = db.execute(select(DispatchRound).where(DispatchRound.booking_id == bid, DispatchRound.status == "OPEN")).scalar_one()
        rnd.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        inv_j = db.execute(select(DispatchInvitation).where(DispatchInvitation.round_id == rnd.id, DispatchInvitation.worker_id == "wrk_jay")).scalar_one()
        inv_j_id = inv_j.id
        db.commit()

    wj = make_client()
    login_client(wj, "jay@brightcarwash.demo", WORKER_PW)
    exp_resp = wj.post(f"/api/worker/offers/{inv_j_id}/accept")
    assert exp_resp.status_code == 409
    assert exp_resp.json()["detail"]["code"] == "EXPIRED"

    # Rebroadcast -> Withdraw -> old invitation rejected!
    assert admin.post(f"/api/admin/bookings/{bid}/dispatch/broadcast", json={"workerIds": ["wrk_jay"]}).status_code == 200
    with Session(engine) as db:
        rnd2 = db.execute(select(DispatchRound).where(DispatchRound.booking_id == bid, DispatchRound.status == "OPEN")).scalar_one()
        inv2_id = db.execute(select(DispatchInvitation.id).where(DispatchInvitation.round_id == rnd2.id)).scalar_one()
    assert admin.post(f"/api/admin/bookings/{bid}/dispatch/withdraw", json={"reason": "Shift check"}).status_code == 200
    w_resp = wj.post(f"/api/worker/offers/{inv2_id}/accept")
    assert w_resp.status_code == 409
    assert w_resp.json()["detail"]["code"] == "WITHDRAWN"

    # All-declined requeues immediately
    assert admin.post(f"/api/admin/bookings/{bid}/dispatch/broadcast", json={"workerIds": ["wrk_jay"]}).status_code == 200
    with Session(engine) as db:
        rnd3 = db.execute(select(DispatchRound).where(DispatchRound.booking_id == bid, DispatchRound.status == "OPEN")).scalar_one()
        inv3_id = db.execute(select(DispatchInvitation.id).where(DispatchInvitation.round_id == rnd3.id)).scalar_one()
    dec = wj.post(f"/api/worker/offers/{inv3_id}/decline", json={"reason": "Far away"})
    assert dec.status_code == 200
    assert dec.json()["roundClosed"] is True

    # Broadcast, Jay accepts, then Admin deactivates Jay -> revokes Jay's session AND flags booking!
    assert admin.post(f"/api/admin/bookings/{bid}/dispatch/broadcast", json={"workerIds": ["wrk_jay"]}).status_code == 200
    with Session(engine) as db:
        rnd4 = db.execute(select(DispatchRound).where(DispatchRound.booking_id == bid, DispatchRound.status == "OPEN")).scalar_one()
        inv4_id = db.execute(select(DispatchInvitation.id).where(DispatchInvitation.round_id == rnd4.id)).scalar_one()
    assert wj.post(f"/api/worker/offers/{inv4_id}/accept").status_code == 200
    assert admin.post("/api/admin/workers/wrk_jay/toggle-active").status_code == 200

    # Jay's existing session MUST now be revoked (401)!
    assert wj.get("/api/worker/me").status_code == 401


def test_overlapping_worker_buffer_exclusion_and_ist_month_metrics():
    admin = make_client()
    login_client(admin, ADMIN_EMAIL, ADMIN_PW)
    c1, c2 = make_client(), make_client()
    b1 = _create_sedan_booking(c1, slot=600, idem="ov-1").json()["reference"]  # 10:00–11:20 w/ buffer
    b2 = _create_sedan_booking(c2, slot=660, idem="ov-2").json()["reference"]  # 11:00–12:20 w/ buffer (overlaps!)

    assert admin.post(f"/api/admin/bookings/{b1}/dispatch/broadcast", json={"workerIds": ["wrk_ravi"]}).status_code == 200
    assert admin.post(f"/api/admin/bookings/{b2}/dispatch/broadcast", json={"workerIds": ["wrk_ravi"]}).status_code == 200

    wr = make_client()
    login_client(wr, "ravi@brightcarwash.demo", WORKER_PW)
    invs = wr.get("/api/worker/offers").json()["offers"]
    i1 = next(i["invitationId"] for i in invs if i["slotMinutes"] == 600)
    i2 = next(i["invitationId"] for i in invs if i["slotMinutes"] == 660)

    def try_accept(inv_id: str):
        wc = make_client()
        login_client(wc, "ravi@brightcarwash.demo", WORKER_PW)
        return wc.post(f"/api/worker/offers/{inv_id}/accept").status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        res = sorted(pool.map(try_accept, [i1, i2]))
    assert res == [200, 409]

    # Verify IST month rollover & TAKEN_BY_OTHER excluded from acceptance rate
    month_str = today_ist().strftime("%Y-%m")
    mrep = admin.get(f"/api/admin/reports/monthly?month={month_str}").json()
    for w in mrep["workerOffers"]:
        denom = w["accepted"] + w["declined"] + w["timedOut"]
        if denom == 0:
            assert w["acceptanceRate"] is None
        else:
            assert w["acceptanceRate"] == round((w["accepted"] / denom) * 100.0, 1)


def test_reassignment_cancellation_reschedule_and_ist_month_rollover():
    admin = make_client()
    login_client(admin, ADMIN_EMAIL, ADMIN_PW)
    cust = make_client()
    bdate = _future_day(3)
    created = _create_sedan_booking(cust, booking_date=bdate, slot=660, idem="rcr-1")
    assert created.status_code == 201
    bid = created.json()["reference"]
    token = created.json()["trackingToken"]

    # Customer exchanges tracking link
    ex = cust.post("/api/track/exchange", json={"token": token})
    assert ex.status_code == 200
    cust.headers["X-CSRF-Token"] = ex.json()["csrfToken"]

    # Broadcast to Jay & Jay accepts
    assert admin.post(f"/api/admin/bookings/{bid}/dispatch/broadcast", json={"workerIds": ["wrk_jay"]}).status_code == 200
    wj = make_client()
    login_client(wj, "jay@brightcarwash.demo", WORKER_PW)
    off = next(o for o in wj.get("/api/worker/offers").json()["offers"] if o["bookingDate"] == bdate and o["slotMinutes"] == 660)
    assert wj.post(f"/api/worker/offers/{off['invitationId']}/accept").status_code == 200
    assert wj.get(f"/api/worker/jobs/{bid}").status_code == 200

    # Customer submits reschedule request -> ORIGINAL booking MUST stay intact at slot 660 & CONFIRMED!
    req_date = _future_day(4)
    rsq = cust.post("/api/track/reschedule-request", json={"requestedDate": req_date, "requestedSlotMinutes": 720, "reason": "Evening better"})
    assert rsq.status_code == 200
    tv = cust.get("/api/track/me").json()
    assert tv["bookingDate"] == bdate
    assert tv["slotMinutes"] == 660
    assert tv["status"] == "CONFIRMED"
    assert tv["pendingReschedule"] is not None

    # Admin reassigns before travel -> Jay's access MUST be revoked (403) & reservation released!
    reass = admin.post(f"/api/admin/bookings/{bid}/dispatch/reassign", json={"reason": "Vehicle swap", "autoBroadcast": False})
    assert reass.status_code == 200
    assert reass.json()["status"] == "REQUESTED"
    assert wj.get(f"/api/worker/jobs/{bid}").status_code == 403
    with Session(engine) as db:
        active_res = db.execute(select(func.count()).select_from(WorkerReservation).where(WorkerReservation.booking_id == bid, WorkerReservation.active.is_(True))).scalar_one()
        assert active_res == 0

    # Admin approves reschedule request -> date/slot moves & booking stays REQUESTED for dispatch
    req_id = tv["pendingReschedule"]["id"]
    app_r = admin.post(f"/api/admin/bookings/{bid}/reschedule-requests/{req_id}/approve")
    assert app_r.status_code == 200
    assert app_r.json()["bookingDate"] == req_date
    assert app_r.json()["slotMinutes"] == 720
    assert app_r.json()["status"] == "REQUESTED"

    # Customer cancels before travel -> capacity released
    canc = cust.post("/api/track/cancel", json={"reason": "No longer needed"})
    assert canc.status_code == 200
    assert cust.get("/api/track/me").json()["status"] == "CANCELLED"

    # Verify cancellation AFTER EN_ROUTE is blocked (409)
    cust2 = make_client()
    c2 = _create_sedan_booking(cust2, booking_date=bdate, slot=840, idem="rcr-2")
    bid2 = c2.json()["reference"]
    ex2 = cust2.post("/api/track/exchange", json={"token": c2.json()["trackingToken"]})
    cust2.headers["X-CSRF-Token"] = ex2.json()["csrfToken"]
    assert admin.post(f"/api/admin/bookings/{bid2}/dispatch/broadcast", json={"workerIds": ["wrk_kunal"]}).status_code == 200
    wk = make_client()
    login_client(wk, "kunal@brightcarwash.demo", WORKER_PW)
    off2 = next(o for o in wk.get("/api/worker/offers").json()["offers"] if o["bookingDate"] == bdate and o["slotMinutes"] == 840)
    assert wk.post(f"/api/worker/offers/{off2['invitationId']}/accept").status_code == 200
    assert wk.post(f"/api/worker/jobs/{bid2}/travel").status_code == 200
    blk = cust2.post("/api/track/cancel", json={"reason": "Too late"})
    assert blk.status_code == 409
    assert blk.json()["detail"]["code"] == "CANCELLATION_BLOCKED"

    # IST month rollover check: 2026-11-30 23:45 IST (18:15 UTC) vs 2026-12-01 00:15 IST (18:45 UTC on Nov 30!)
    from app.time_utils import to_ist_date
    dt_nov_ist = datetime(2026, 11, 30, 18, 15, tzinfo=timezone.utc)
    dt_dec_ist = datetime(2026, 11, 30, 18, 45, tzinfo=timezone.utc)
    assert to_ist_date(dt_nov_ist) == date(2026, 11, 30)
    assert to_ist_date(dt_dec_ist) == date(2026, 12, 1)

    with Session(engine) as db:
        b_nov = Booking(
            id="BR-ROLL-NOV", booking_date=date(2026, 11, 30), slot_minutes=1400,
            scheduled_start_utc=dt_nov_ist, scheduled_end_utc=dt_nov_ist + timedelta(minutes=30),
            buffered_end_utc=dt_nov_ist + timedelta(minutes=50),
            customer_name="Nov Roll", customer_phone="+91 90000 00001", customer_phone_norm="9000000001",
            vehicle_model="Swift", vehicle_category="hatchback", service_id="pkg_exterior",
            service_name="Exterior Wash", service_inclusions=[], duration_minutes=40, travel_buffer_minutes=20,
            price_paise=29900, service_area_id="area_radhanpur", locality="Radhanpur Road", address="Test",
            status="COMPLETED", assigned_worker_id="wrk_jay", actual_worker_id="wrk_jay",
            completed_at=dt_nov_ist, completed_date_ist=to_ist_date(dt_nov_ist),
            created_at=dt_nov_ist, created_date_ist=to_ist_date(dt_nov_ist),
        )
        b_dec = Booking(
            id="BR-ROLL-DEC", booking_date=date(2026, 12, 1), slot_minutes=15,
            scheduled_start_utc=dt_dec_ist, scheduled_end_utc=dt_dec_ist + timedelta(minutes=30),
            buffered_end_utc=dt_dec_ist + timedelta(minutes=50),
            customer_name="Dec Roll", customer_phone="+91 90000 00002", customer_phone_norm="9000000002",
            vehicle_model="City", vehicle_category="sedan", service_id="pkg_inside_out",
            service_name="Inside + Out", service_inclusions=[], duration_minutes=60, travel_buffer_minutes=20,
            price_paise=59900, service_area_id="area_radhanpur", locality="Radhanpur Road", address="Test",
            status="COMPLETED", assigned_worker_id="wrk_kunal", actual_worker_id="wrk_kunal",
            completed_at=dt_dec_ist, completed_date_ist=to_ist_date(dt_dec_ist),
            created_at=dt_dec_ist, created_date_ist=to_ist_date(dt_dec_ist),
        )
        db.add_all([b_nov, b_dec])
        db.flush()
        db.add(PaymentReceipt(
            id="rcpt_roll_dec", booking_id="BR-ROLL-DEC", amount_paise=59900, method="UPI",
            collector_worker_id="wrk_kunal", confirmed_by_account_id="acc_admin",
            confirmed_at=dt_dec_ist, collected_date_ist=date(2026, 12, 1),
        ))
        db.commit()

    d_nov = admin.get("/api/admin/reports/daily?date=2026-11-30").json()
    d_dec = admin.get("/api/admin/reports/daily?date=2026-12-01").json()
    assert any(r["id"] == "BR-ROLL-NOV" for r in d_nov["completedBookings"])
    assert not any(r["id"] == "BR-ROLL-DEC" for r in d_nov["completedBookings"])
    assert any(r["id"] == "BR-ROLL-DEC" for r in d_dec["completedBookings"])
    assert any(r["id"] == "BR-ROLL-DEC" for r in d_dec["collectionBookings"])
