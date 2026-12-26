"""Guarded, repeatable synthetic demo seed script for BRIGHT Door Step Car Wash.

Safety guards:
1. Requires ALLOW_DEMO_SEED=true.
2. Refuses to run unless the target database name clearly identifies a disposable
   local/dev/test/demo/preview/branch database.
3. Never prints passwords, hashes, or tracking tokens.
"""
from __future__ import annotations

import os
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import urlparse

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.pg_driver import bootstrap_pg_driver

bootstrap_pg_driver()

from sqlalchemy import delete, select, text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import SessionLocal, build_engine
from app.models import (
    Booking,
    BookingChecklistItem,
    BookingEvent,
    BookingIssue,
    CompanySettings,
    CustomerTrackingGrant,
    DispatchInvitation,
    DispatchRound,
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
    WorkerReservation,
    WorkerServiceArea,
)
from app.security import generate_token, hash_password, sha256_hex
from app.time_utils import ist_date_slot_to_utc, make_tstzrange, normalize_phone, today_ist

ALLOWED_DB_TOKENS = ("bright_dev", "bright_test", "demo", "dev", "preview", "branch", "test")


def _assert_safe_target(db_url: str) -> str:
    if os.environ.get("ALLOW_DEMO_SEED", "").lower() != "true":
        raise RuntimeError(
            "Seed blocked: set ALLOW_DEMO_SEED=true to seed a disposable demo database."
        )
    parsed = urlparse(db_url)
    db_name = (parsed.path or "").lstrip("/").lower()
    if not any(tok in db_name for tok in ALLOWED_DB_TOKENS):
        raise RuntimeError(
            f"Seed blocked: database '{db_name}' is not recognized as a disposable demo/dev/test database."
        )
    return db_name


def _get_seed_password(env_name: str) -> str:
    val = os.environ.get(env_name, "").strip()
    if not val:
        raise RuntimeError(f"Seed requires {env_name}. Set your own demo password; none is built in.")
    return val


def _prev_month_day(base: date, day_num: int) -> date:
    first_of_curr = date(base.year, base.month, 1)
    last_of_prev = first_of_curr - timedelta(days=1)
    return date(last_of_prev.year, last_of_prev.month, min(day_num, last_of_prev.day))


def _curr_month_day(base: date, day_num: int) -> date:
    safe_day = min(day_num, max(1, base.day - 1)) if base.day > 1 else 1
    return date(base.year, base.month, safe_day)


def _clear_demo_operational_tables(db: Session) -> None:
    # Delete operational rows in FK-safe order so re-running seed produces a clean repeatable state.
    for model in (
        Notification,
        BookingEvent,
        PaymentReceipt,
        PaymentReport,
        BookingIssue,
        BookingChecklistItem,
        WorkerReservation,
        DispatchInvitation,
        DispatchRound,
        RescheduleRequest,
        CustomerTrackingGrant,
        Booking,
    ):
        db.execute(delete(model))


def seed_database(db: Session, reset_operational: bool = True) -> dict[str, int]:
    now = db.execute(text("SELECT now()")).scalar_one()
    ist_today = today_ist(now)

    # 1. Company settings
    settings_row = db.execute(select(CompanySettings).where(CompanySettings.id == 1)).scalar_one_or_none()
    if settings_row is None:
        settings_row = CompanySettings(id=1)
        db.add(settings_row)
    settings_row.company_name = "BRIGHT Door Step Car Wash"
    settings_row.city = "Mehsana"
    settings_row.state = "Gujarat"
    settings_row.phone = "+91 91574 90456"
    settings_row.whatsapp = "+91 91574 90456"
    settings_row.instagram = "@bright_car_07"
    settings_row.email = "operations@brightcarwash.demo"
    settings_row.currency = "INR"
    settings_row.timezone = "Asia/Kolkata"
    settings_row.operating_start_minutes = 480
    settings_row.operating_end_minutes = 1080
    settings_row.slot_increment_minutes = 30
    settings_row.advance_notice_minutes = 60
    settings_row.travel_buffer_minutes = 20
    settings_row.offer_expiry_minutes = 10
    settings_row.max_advance_days = 14
    settings_row.dispatch_mode = "GROUP_BROADCAST"

    # 2. Service areas (Mehsana demo areas)
    areas_data = [
        ("area_radhanpur", "Radhanpur Road", "West Mehsana (Demo)", 20, True, "Residential societies and bungalows — demo zone."),
        ("area_modhera", "Modhera Road", "North-West Mehsana (Demo)", 20, True, "High morning enquiry volume — demo zone."),
        ("area_ramosana", "Ramosana", "South-East Mehsana (Demo)", 20, True, "Bypass & apartment clusters — demo zone."),
        ("area_palavasna", "Palavasna", "South Mehsana (Demo)", 20, True, "Independent homes and villas — demo zone."),
        ("area_gidc", "Mehsana GIDC", "Industrial Belt (Demo)", 25, True, "Confirm gate pass permission before travel."),
        ("area_visnagar", "Visnagar Road", "East Mehsana (Demo)", 20, True, "Society parking check recommended."),
        ("area_nagalpur", "Nagalpur", "Central-East Mehsana (Demo)", 20, True, "Demo zone pending final owner PIN confirmation."),
        ("area_highway", "Highway Circle", "Central Mehsana (Demo)", 20, False, "Paused for demo scheduling toggle."),
    ]
    area_by_id: dict[str, ServiceArea] = {}
    for aid, name, zone, buf, active, notes in areas_data:
        area = db.execute(select(ServiceArea).where(ServiceArea.id == aid)).scalar_one_or_none()
        if area is None:
            area = ServiceArea(id=aid, name=name, zone_label=zone, travel_buffer_minutes=buf, active=active, notes=notes)
            db.add(area)
        else:
            area.name = name
            area.zone_label = zone
            area.travel_buffer_minutes = buf
            area.active = active
            area.notes = notes
        area_by_id[aid] = area

    # 3. Vehicle categories
    categories = [
        ("hatchback", "Hatchback", "Compact city cars and five-door hatchbacks.", ["Maruti Swift", "Hyundai i20", "Maruti Baleno", "Tata Altroz", "Maruti WagonR"]),
        ("sedan", "Sedan", "Compact and executive three-box sedans.", ["Honda City", "Hyundai Verna", "Honda Amaze", "Skoda Slavia", "Maruti Dzire"]),
        ("suv_muv", "SUV/MUV", "Compact SUVs, full-size SUVs, and family MPVs.", ["Hyundai Creta", "Kia Seltos", "Tata Nexon", "Mahindra XUV700", "Maruti Ertiga"]),
    ]
    for key, label, desc, samples in categories:
        cat = db.execute(select(VehicleCategory).where(VehicleCategory.key == key)).scalar_one_or_none()
        if cat is None:
            db.add(VehicleCategory(key=key, label=label, description=desc, sample_models=samples, active=True))
        else:
            cat.label = label
            cat.description = desc
            cat.sample_models = samples
            cat.active = True

    # 4. Wash packages (integer paise; stable checklist item IDs)
    packages_data = [
        (
            "pkg_exterior",
            "Exterior Wash",
            "Fresh doorstep foam rinse and safe microfiber drying for everyday road dust.",
            [
                {"id": "body_foam_wash", "label": "Body foam wash"},
                {"id": "wheels_tyres", "label": "Wheel & tyre cleaning"},
                {"id": "exterior_glass", "label": "Exterior glass wipe"},
                {"id": "microfiber_dry", "label": "Microfiber drying"},
            ],
            40,
            29900,
            34900,
            39900,
            None,
            1,
        ),
        (
            "pkg_inside_out",
            "Inside + Out",
            "Complete exterior wash combined with thorough cabin vacuuming and interior wipe.",
            [
                {"id": "exterior_wash", "label": "Complete exterior wash"},
                {"id": "cabin_vacuum", "label": "Full cabin vacuum"},
                {"id": "floor_mats", "label": "Floor mats wash & dry"},
                {"id": "dashboard_console", "label": "Dashboard & console wipe"},
            ],
            60,
            54900,
            59900,
            69900,
            "Most Booked",
            2,
        ),
        (
            "pkg_deep_clean",
            "Deep Clean",
            "Extended detailing session covering seats, boot space, door pads, and trims.",
            [
                {"id": "inside_out_base", "label": "Everything in Inside + Out"},
                {"id": "seat_detailing", "label": "Detailed seat cleaning"},
                {"id": "boot_area", "label": "Boot area vacuum & wipe"},
                {"id": "trims_door_panels", "label": "Interior trims & door panels"},
            ],
            120,
            99900,
            119900,
            139900,
            "Full Detail",
            3,
        ),
    ]
    pkg_map: dict[str, WashPackage] = {}
    for pid, name, desc, incl, dur, p_hb, p_sd, p_suv, badge, order in packages_data:
        pkg = db.execute(select(WashPackage).where(WashPackage.id == pid)).scalar_one_or_none()
        if pkg is None:
            pkg = WashPackage(
                id=pid,
                name=name,
                description=desc,
                inclusions=incl,
                duration_minutes=dur,
                price_hatchback_paise=p_hb,
                price_sedan_paise=p_sd,
                price_suv_muv_paise=p_suv,
                active=True,
                badge=badge,
                sort_order=order,
            )
            db.add(pkg)
        else:
            pkg.name = name
            pkg.description = desc
            pkg.inclusions = incl
            pkg.duration_minutes = dur
            pkg.price_hatchback_paise = p_hb
            pkg.price_sedan_paise = p_sd
            pkg.price_suv_muv_paise = p_suv
            pkg.badge = badge
            pkg.sort_order = order
            pkg.active = True
        pkg_map[pid] = pkg

    db.flush()

    # 5. Staff accounts & workers
    admin_email = os.environ.get("SEED_ADMIN_EMAIL", "admin@brightcarwash.demo").strip().lower()
    admin_pw_hash = hash_password(_get_seed_password("SEED_ADMIN_PASSWORD"))
    worker_pw_hash = hash_password(_get_seed_password("SEED_WORKER_PASSWORD"))

    admin_acc = db.execute(select(StaffAccount).where(StaffAccount.id == "acc_admin")).scalar_one_or_none()
    if admin_acc is None:
        admin_acc = StaffAccount(
            id="acc_admin",
            email=admin_email,
            phone="+91 91574 90456",
            name="Dev Rabadiya",
            role="ADMIN",
            password_hash=admin_pw_hash,
            active=True,
            avatar_initials="DR",
        )
        db.add(admin_acc)
    else:
        admin_acc.email = admin_email
        admin_acc.password_hash = admin_pw_hash
        admin_acc.active = True

    all_active_areas = [
        "area_radhanpur",
        "area_modhera",
        "area_ramosana",
        "area_palavasna",
        "area_gidc",
        "area_visnagar",
        "area_nagalpur",
    ]

    workers_data = [
        ("wrk_jay", "acc_wrk_jay", "jay@brightcarwash.demo", "Jay Patel", "+91 98000 00101", "Senior Wash Specialist", "JP", "#FFC107", 480, 1020, all_active_areas, date(2026, 8, 12)),
        ("wrk_kunal", "acc_wrk_kunal", "kunal@brightcarwash.demo", "Kunal Shah", "+91 98000 00102", "Doorstep Wash Specialist", "KS", "#0074BA", 510, 1050, all_active_areas, date(2026, 9, 4)),
        ("wrk_ravi", "acc_wrk_ravi", "ravi@brightcarwash.demo", "Ravi Makwana", "+91 98000 00103", "Interior Detail Specialist", "RM", "#0F764D", 540, 1080, [a for a in all_active_areas if a != "area_gidc"], date(2026, 9, 20)),
        ("wrk_chirag", "acc_wrk_chirag", "chirag@brightcarwash.demo", "Chirag Solanki", "+91 98000 00104", "Wash Associate", "CS", "#7C3AED", 480, 960, ["area_radhanpur", "area_modhera", "area_gidc", "area_visnagar"], date(2026, 10, 15)),
    ]
    worker_map: dict[str, Worker] = {}
    for wid, aid, email, name, phone, role_label, initials, color, s_start, s_end, area_ids, joined in workers_data:
        acc = db.execute(select(StaffAccount).where(StaffAccount.id == aid)).scalar_one_or_none()
        if acc is None:
            acc = StaffAccount(
                id=aid,
                email=email,
                phone=phone,
                name=name,
                role="WORKER",
                password_hash=worker_pw_hash,
                active=True,
                avatar_initials=initials,
            )
            db.add(acc)
        else:
            acc.email = email
            acc.name = name
            acc.password_hash = worker_pw_hash
            acc.active = True

        wrk = db.execute(select(Worker).where(Worker.id == wid)).scalar_one_or_none()
        if wrk is None:
            wrk = Worker(
                id=wid,
                account_id=aid,
                name=name,
                phone=phone,
                role_label=role_label,
                avatar_initials=initials,
                avatar_color=color,
                shift_start_minutes=s_start,
                shift_end_minutes=s_end,
                active=True,
                approval_status="APPROVED",
                joined_date=joined,
            )
            db.add(wrk)
        else:
            wrk.name = name
            wrk.phone = phone
            wrk.role_label = role_label
            wrk.shift_start_minutes = s_start
            wrk.shift_end_minutes = s_end
            wrk.active = True
            wrk.approval_status = "APPROVED"
        db.flush()

        db.execute(delete(WorkerServiceArea).where(WorkerServiceArea.worker_id == wid))
        for area_id in area_ids:
            db.add(WorkerServiceArea(worker_id=wid, service_area_id=area_id))
        worker_map[wid] = wrk

    # Deterministic worker leaves (Chirag on leave 3 days ahead; Ravi upcoming leave)
    db.execute(delete(WorkerLeave))
    db.add(WorkerLeave(
        id="lv_ravi_demo",
        worker_id="wrk_ravi",
        start_date=ist_today + timedelta(days=5),
        end_date=ist_today + timedelta(days=6),
        reason="Family function (demo)",
    ))
    db.add(WorkerLeave(
        id="lv_chirag_demo",
        worker_id="wrk_chirag",
        start_date=ist_today + timedelta(days=1),
        end_date=ist_today + timedelta(days=1),
        reason="Personal leave (demo)",
    ))
    db.flush()

    if reset_operational:
        _clear_demo_operational_tables(db)
        db.flush()

    # Check if already seeded when reset_operational=False
    existing_count = db.execute(select(Booking.id).limit(1)).first()
    if existing_count and not reset_operational:
        db.commit()
        return {"bookings": 0, "skipped": 1}

    # Helper to create synthetic bookings
    def make_booking(
        bid: str,
        b_date: date,
        slot_min: int,
        cust_name: str,
        cust_phone: str,
        veh_model: str,
        veh_cat: str,
        pkg_id: str,
        area_id: str,
        address: str,
        status: str,
        assigned: str | None = None,
        actual: str | None = None,
        source: str = "WEBSITE",
        has_water: bool = True,
        has_power: bool = True,
        has_parking: bool = True,
        notes: str | None = None,
        completed_date: date | None = None,
        cancelled_date: date | None = None,
        cancel_reason: str | None = None,
    ) -> Booking:
        pkg = pkg_map[pkg_id]
        area = area_by_id[area_id]
        start_utc = ist_date_slot_to_utc(b_date, slot_min)
        end_utc = start_utc + timedelta(minutes=pkg.duration_minutes)
        buf_end_utc = end_utc + timedelta(minutes=area.travel_buffer_minutes)
        created_utc = start_utc - timedelta(hours=18)
        b = Booking(
            id=bid,
            booking_date=b_date,
            slot_minutes=slot_min,
            scheduled_start_utc=start_utc,
            scheduled_end_utc=end_utc,
            buffered_end_utc=buf_end_utc,
            customer_name=cust_name,
            customer_phone=cust_phone,
            customer_phone_norm=normalize_phone(cust_phone),
            vehicle_model=veh_model,
            vehicle_category=veh_cat,
            service_id=pkg.id,
            service_name=pkg.name,
            service_inclusions=pkg.inclusions,
            duration_minutes=pkg.duration_minutes,
            travel_buffer_minutes=area.travel_buffer_minutes,
            price_paise=pkg.price_for_category(veh_cat),
            service_area_id=area.id,
            locality=area.name,
            address=address,
            pin_code="384002",
            landmark="Near demo circle",
            access_notes=notes,
            has_parking_permission=has_parking,
            has_water=has_water,
            has_power=has_power,
            access_uncertain=not (has_parking and has_water and has_power),
            status=status,
            assigned_worker_id=assigned,
            actual_worker_id=actual,
            source=source,
            created_at=created_utc,
            created_date_ist=b_date - timedelta(days=1),
        )
        if status in ("EN_ROUTE", "IN_PROGRESS", "COMPLETED"):
            b.en_route_at = start_utc - timedelta(minutes=15)
        if status in ("IN_PROGRESS", "COMPLETED"):
            b.actual_start_at = start_utc
        if status == "COMPLETED":
            c_date = completed_date or b_date
            b.completed_at = ist_date_slot_to_utc(c_date, slot_min + pkg.duration_minutes)
            b.completed_date_ist = c_date
        if status == "CANCELLED":
            x_date = cancelled_date or b_date
            b.cancelled_at = ist_date_slot_to_utc(x_date, max(480, slot_min - 90))
            b.cancelled_date_ist = x_date
            b.cancel_reason = cancel_reason or "Customer changed plans (demo)"
            b.cancelled_by = "CUSTOMER"
        db.add(b)
        db.flush()

        # Snapshot checklist items
        for idx, item in enumerate(pkg.inclusions):
            done = status == "COMPLETED" or (status == "IN_PROGRESS" and idx < 2)
            db.add(
                BookingChecklistItem(
                    id=f"chk_{bid}_{item['id']}",
                    booking_id=bid,
                    item_key=item["id"],
                    label=item["label"],
                    sort_order=idx,
                    completed=done,
                    completed_at=(b.actual_start_at + timedelta(minutes=10 * (idx + 1))) if done and b.actual_start_at else None,
                    completed_by_worker_id=(actual or assigned) if done else None,
                )
            )
        # Synthetic tracking grant (digest only)
        db.add(
            CustomerTrackingGrant(
                id=f"trg_{bid}",
                booking_id=bid,
                token_digest=sha256_hex(generate_token(32)),
                csrf_token=generate_token(24),
            )
        )
        return b

    # --- Previous Month Bookings (for 2-month reporting verification) ---
    prev_specs = [
        ("BR-1041", _prev_month_day(ist_today, 8), 540, "Rohan Mehta", "+91 98250 11001", "Maruti Swift", "hatchback", "pkg_exterior", "area_radhanpur", "B-12 Demo Heights, Radhanpur Road", "wrk_jay", "CASH", _prev_month_day(ist_today, 8)),
        ("BR-1042", _prev_month_day(ist_today, 14), 600, "Priya Desai", "+91 98250 11002", "Honda City", "sedan", "pkg_inside_out", "area_modhera", "14 Sample Bungalows, Modhera Road", "wrk_kunal", "UPI", _prev_month_day(ist_today, 14)),
        ("BR-1043", _prev_month_day(ist_today, 20), 660, "Hitesh Barot", "+91 98250 11003", "Hyundai Creta", "suv_muv", "pkg_deep_clean", "area_ramosana", "C-4 Green Demo Park, Ramosana", "wrk_ravi", "UPI", _prev_month_day(ist_today, 21)),
        ("BR-1044", _prev_month_day(ist_today, 25), 720, "Neha Trivedi", "+91 98250 11004", "Maruti Baleno", "hatchback", "pkg_inside_out", "area_palavasna", "7 Villa Demo Lane, Palavasna", "wrk_jay", "CASH", _prev_month_day(ist_today, 25)),
    ]
    for bid, bdate, slot, cname, cphone, car, cat, pkg_id, area_id, addr, wrk_id, method, paid_date in prev_specs:
        b = make_booking(bid, bdate, slot, cname, cphone, car, cat, pkg_id, area_id, addr, "COMPLETED", assigned=wrk_id, actual=wrk_id, completed_date=bdate)
        rnd_id = f"rnd_{bid}_1"
        db.add(DispatchRound(
            id=rnd_id, booking_id=bid, round_number=1, status="CLAIMED",
            sent_at=b.created_at + timedelta(hours=1), expires_at=b.created_at + timedelta(hours=1, minutes=10),
            closed_at=b.created_at + timedelta(hours=1, minutes=3), winning_worker_id=wrk_id,
            winning_invitation_id=f"inv_{bid}_{wrk_id}", created_by_account_id="acc_admin",
        ))
        db.flush()
        db.add(DispatchInvitation(
            id=f"inv_{bid}_{wrk_id}", round_id=rnd_id, booking_id=bid, worker_id=wrk_id,
            outcome="ACCEPTED", sent_at=b.created_at + timedelta(hours=1),
            expires_at=b.created_at + timedelta(hours=1, minutes=10), responded_at=b.created_at + timedelta(hours=1, minutes=3),
        ))
        if wrk_id != "wrk_kunal":
            db.add(DispatchInvitation(
                id=f"inv_{bid}_wrk_kunal", round_id=rnd_id, booking_id=bid, worker_id="wrk_kunal",
                outcome="TAKEN_BY_OTHER", sent_at=b.created_at + timedelta(hours=1),
                expires_at=b.created_at + timedelta(hours=1, minutes=10), responded_at=b.created_at + timedelta(hours=1, minutes=3),
                reason="Another worker accepted this wash",
            ))
        db.add(PaymentReceipt(
            id=f"rcpt_{bid}", booking_id=bid, amount_paise=b.price_paise, method=method,
            collector_worker_id=wrk_id, confirmed_by_account_id="acc_admin",
            confirmed_at=ist_date_slot_to_utc(paid_date, 900), collected_date_ist=paid_date, note="Demo receipt",
        ))
        db.add(BookingEvent(
            id=f"ev_{bid}_done", booking_id=bid, actor_type="WORKER", actor_name=worker_map[wrk_id].name,
            action="Completed wash with checklist", prior_state="IN_PROGRESS", new_state="COMPLETED",
            tone="success", created_at=b.completed_at,
        ))

    # --- Current Month Historical Bookings ---
    d_m3 = ist_today - timedelta(days=3)
    d_m2 = ist_today - timedelta(days=2)
    d_m1 = ist_today - timedelta(days=1)

    b1045 = make_booking("BR-1045", d_m3, 540, "Sanjay Joshi", "+91 98250 12001", "Hyundai Verna", "sedan", "pkg_inside_out", "area_radhanpur", "A-21 Demo Residency, Radhanpur Road", "COMPLETED", assigned="wrk_jay", actual="wrk_jay", completed_date=d_m3)
    db.add(DispatchRound(id="rnd_1045_1", booking_id="BR-1045", round_number=1, status="CLAIMED", sent_at=b1045.created_at + timedelta(hours=2), expires_at=b1045.created_at + timedelta(hours=2, minutes=10), closed_at=b1045.created_at + timedelta(hours=2, minutes=4), winning_worker_id="wrk_jay", winning_invitation_id="inv_1045_jay", created_by_account_id="acc_admin"))
    db.flush()
    db.add(DispatchInvitation(id="inv_1045_jay", round_id="rnd_1045_1", booking_id="BR-1045", worker_id="wrk_jay", outcome="ACCEPTED", sent_at=b1045.created_at + timedelta(hours=2), expires_at=b1045.created_at + timedelta(hours=2, minutes=10), responded_at=b1045.created_at + timedelta(hours=2, minutes=4)))
    db.add(DispatchInvitation(id="inv_1045_kunal", round_id="rnd_1045_1", booking_id="BR-1045", worker_id="wrk_kunal", outcome="DECLINED", sent_at=b1045.created_at + timedelta(hours=2), expires_at=b1045.created_at + timedelta(hours=2, minutes=10), responded_at=b1045.created_at + timedelta(hours=2, minutes=2), reason="Travel distance"))
    db.add(DispatchInvitation(id="inv_1045_ravi", round_id="rnd_1045_1", booking_id="BR-1045", worker_id="wrk_ravi", outcome="TAKEN_BY_OTHER", sent_at=b1045.created_at + timedelta(hours=2), expires_at=b1045.created_at + timedelta(hours=2, minutes=10), responded_at=b1045.created_at + timedelta(hours=2, minutes=4), reason="Another worker accepted this wash"))
    db.add(PaymentReceipt(id="rcpt_1045", booking_id="BR-1045", amount_paise=b1045.price_paise, method="UPI", collector_worker_id="wrk_jay", confirmed_by_account_id="acc_admin", confirmed_at=ist_date_slot_to_utc(d_m3, 840), collected_date_ist=d_m3, note="Demo UPI"))

    b1046 = make_booking("BR-1046", d_m2, 600, "Kajal Panchal", "+91 98250 12002", "Kia Seltos", "suv_muv", "pkg_deep_clean", "area_modhera", "55 Demo Avenue, Modhera Road", "COMPLETED", assigned="wrk_kunal", actual="wrk_kunal", completed_date=d_m2)
    db.add(PaymentReceipt(id="rcpt_1046", booking_id="BR-1046", amount_paise=b1046.price_paise, method="CASH", collector_worker_id="wrk_kunal", confirmed_by_account_id="acc_admin", confirmed_at=ist_date_slot_to_utc(d_m1, 660), collected_date_ist=d_m1, note="Collected next day"))

    b1047 = make_booking("BR-1047", d_m1, 660, "Ankit Soni", "+91 98250 12003", "Maruti Dzire", "sedan", "pkg_exterior", "area_visnagar", "9 Demo Society, Visnagar Road", "COMPLETED", assigned="wrk_ravi", actual="wrk_ravi", completed_date=d_m1)
    db.add(PaymentReport(id="prep_1047", booking_id="BR-1047", worker_id="wrk_ravi", method="UPI", amount_paise=b1047.price_paise, note="Customer showed UPI screenshot (demo)", status="PENDING_REVIEW"))
    db.add(DispatchRound(id="rnd_1047_1", booking_id="BR-1047", round_number=1, status="EXPIRED", sent_at=b1047.created_at + timedelta(hours=3), expires_at=b1047.created_at + timedelta(hours=3, minutes=10), closed_at=b1047.created_at + timedelta(hours=3, minutes=10), created_by_account_id="acc_admin"))
    db.flush()
    db.add(DispatchInvitation(id="inv_1047_chirag", round_id="rnd_1047_1", booking_id="BR-1047", worker_id="wrk_chirag", outcome="TIMED_OUT", sent_at=b1047.created_at + timedelta(hours=3), expires_at=b1047.created_at + timedelta(hours=3, minutes=10), responded_at=b1047.created_at + timedelta(hours=3, minutes=10), reason="Offer window expired"))

    b1048 = make_booking("BR-1048", d_m1, 840, "Viral Thakor", "+91 98250 12004", "Tata Nexon", "suv_muv", "pkg_inside_out", "area_nagalpur", "401 Demo Tower, Nagalpur", "COMPLETED", assigned="wrk_jay", actual="wrk_jay", completed_date=d_m1)
    # Intentionally UNPAID outstanding booking
    db.add(BookingEvent(id="ev_1048_done", booking_id="BR-1048", actor_type="WORKER", actor_name="Jay Patel", action="Completed wash — payment pending", prior_state="IN_PROGRESS", new_state="COMPLETED", tone="success", created_at=b1048.completed_at))

    make_booking("BR-1049", d_m1, 780, "Meera Dave", "+91 98250 12005", "Hyundai i20", "hatchback", "pkg_exterior", "area_palavasna", "3 Demo Park, Palavasna", "CANCELLED", cancelled_date=d_m1, cancel_reason="Out of station (demo)")

    # --- Today's Live Operational Bookings ---
    b1050 = make_booking("BR-1050", ist_today, 570, "Dhaval Parmar", "+91 98250 13001", "Honda Amaze", "sedan", "pkg_inside_out", "area_radhanpur", "B-204 Demo Orchid, Radhanpur Road", "CONFIRMED", assigned="wrk_jay")
    db.add(WorkerReservation(id="res_1050", booking_id=b1050.id, worker_id="wrk_jay", reserved_range=make_tstzrange(b1050.scheduled_start_utc, b1050.buffered_end_utc), active=True))
    db.add(BookingEvent(id="ev_1050_conf", booking_id=b1050.id, actor_type="WORKER", actor_name="Jay Patel", action="Accepted offer — booking confirmed", prior_state="OFFERED", new_state="CONFIRMED", tone="success"))

    b1051 = make_booking("BR-1051", ist_today, 660, "Sneha Chauhan", "+91 98250 13002", "Skoda Slavia", "sedan", "pkg_inside_out", "area_modhera", "18 Demo Bungalow, Modhera Road", "IN_PROGRESS", assigned="wrk_kunal", actual="wrk_kunal")
    db.add(WorkerReservation(id="res_1051", booking_id=b1051.id, worker_id="wrk_kunal", reserved_range=make_tstzrange(b1051.scheduled_start_utc, b1051.buffered_end_utc), active=True))
    db.add(BookingIssue(id="iss_1051", booking_id=b1051.id, worker_id="wrk_kunal", issue_type="MISSING_UTILITIES", note="Power socket is 20m away; checking with watchman (demo).", resolved=False))

    # Active shared group broadcast round (expires 10 min from now)
    b1052 = make_booking("BR-1052", ist_today, 840, "Parth Vyas", "+91 98250 13003", "Hyundai Verna", "sedan", "pkg_inside_out", "area_radhanpur", "12 Shanti Demo Society, Radhanpur Road", "OFFERED", has_power=False, notes="Call watchman at gate 2")
    db.add(DispatchRound(
        id="rnd_1052_1", booking_id="BR-1052", round_number=1, status="OPEN",
        sent_at=now, expires_at=now + timedelta(minutes=10), created_by_account_id="acc_admin",
    ))
    db.flush()
    for w_id in ("wrk_jay", "wrk_kunal", "wrk_ravi"):
        db.add(DispatchInvitation(
            id=f"inv_1052_{w_id}", round_id="rnd_1052_1", booking_id="BR-1052",
            worker_id=w_id, outcome="PENDING", sent_at=now, expires_at=now + timedelta(minutes=10),
        ))
    db.add(BookingEvent(id="ev_1052_rnd", booking_id="BR-1052", actor_type="ADMIN", actor_name="Dev Rabadiya", action="Broadcast round 1 to 3 eligible workers", prior_state="REQUESTED", new_state="OFFERED", detail="Shared 10-minute response window.", tone="gold"))

    # Unassigned REQUESTED booking ready for dispatch
    b1053 = make_booking("BR-1053", ist_today, 930, "Kiran Raval", "+91 98250 13004", "Tata Altroz", "hatchback", "pkg_exterior", "area_ramosana", "D-7 Demo Avenue, Ramosana", "REQUESTED", source="PHONE_MANUAL")
    db.add(BookingEvent(id="ev_1053_req", booking_id="BR-1053", actor_type="CUSTOMER", actor_name="Kiran Raval", action="Booking request received", new_state="REQUESTED", tone="info"))

    # Upcoming tomorrow booking
    b1054 = make_booking("BR-1054", ist_today + timedelta(days=1), 600, "Bhavin Shah", "+91 98250 13005", "Mahindra XUV700", "suv_muv", "pkg_deep_clean", "area_palavasna", "22 Demo Villas, Palavasna", "REQUESTED")
    db.add(BookingEvent(id="ev_1054_req", booking_id="BR-1054", actor_type="CUSTOMER", actor_name="Bhavin Shah", action="Booking request received", new_state="REQUESTED", tone="info"))

    # Notifications
    db.add(Notification(id="ntf_adm_1", recipient_role="ADMIN", booking_id="BR-1053", title="Unassigned booking · BR-1053", subtitle="Tata Altroz · Ramosana — ready to broadcast.", category="DISPATCH", severity="warning"))
    db.add(Notification(id="ntf_adm_2", recipient_role="ADMIN", booking_id="BR-1051", title="Issue reported · BR-1051", subtitle="Kunal Shah flagged power socket distance.", category="ISSUE", severity="error"))
    db.add(Notification(id="ntf_adm_3", recipient_role="ADMIN", booking_id="BR-1047", title="Payment report pending · BR-1047", subtitle="Ravi Makwana reported ₹349 UPI for review.", category="PAYMENT", severity="info"))
    for w_id in ("wrk_jay", "wrk_kunal", "wrk_ravi"):
        db.add(Notification(id=f"ntf_wrk_{w_id}_1", recipient_role="WORKER", recipient_worker_id=w_id, booking_id="BR-1052", title="New nearby offer · Inside + Out", subtitle="Radhanpur Road · Respond within 10 min.", category="DISPATCH", severity="warning"))

    # Advance sequence safely past demo IDs
    db.execute(text("SELECT setval('booking_ref_seq', GREATEST(1057, (SELECT nextval('booking_ref_seq'))), false);"))
    db.commit()
    return {
        "areas": len(areas_data),
        "packages": len(packages_data),
        "workers": len(workers_data),
        "bookings": 14,
    }


def main() -> int:
    settings = get_settings()
    db_url = os.environ.get("DATABASE_URL_UNPOOLED") or settings.normalized_unpooled_db_url
    if db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql+psycopg://", 1)
    elif db_url.startswith("postgresql://") and "+psycopg" not in db_url:
        db_url = db_url.replace("postgresql://", "postgresql+psycopg://", 1)

    db_name = _assert_safe_target(db_url)
    eng = build_engine(url=db_url, use_null_pool=True)
    with Session(eng) as db:
        summary = seed_database(db, reset_operational=os.environ.get("SEED_RESET", "true").lower() == "true")
    eng.dispose()
    print(f"Seeded disposable database '{db_name}' successfully: {summary}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
