"""Daily & Monthly reporting reconciliation in Asia/Kolkata (IST) + safe CSV export."""
from __future__ import annotations

import csv
import io
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import Booking, DispatchInvitation, PaymentReceipt, Worker
from app.time_utils import ist_month_bounds_date, to_ist_date

CSV_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def sanitize_csv_cell(value: object) -> str:
    text = "" if value is None else str(value)
    if text and text[0] in CSV_FORMULA_PREFIXES:
        return "'" + text
    return text


def serialize_booking_brief(b: Booking) -> dict:
    receipt = b.receipt
    pending_report = next((r for r in b.payment_reports if r.status == "PENDING_REVIEW"), None)
    payment_status = "PAID" if receipt else ("PENDING_REVIEW" if pending_report else "UNPAID")
    return {
        "id": b.id,
        "bookingDate": b.booking_date.isoformat(),
        "slotMinutes": b.slot_minutes,
        "customerName": b.customer_name,
        "vehicleModel": b.vehicle_model,
        "vehicleCategory": b.vehicle_category,
        "serviceId": b.service_id,
        "serviceName": b.service_name,
        "durationMinutes": b.duration_minutes,
        "pricePaise": b.price_paise,
        "amountInr": b.price_paise // 100,
        "locality": b.locality,
        "status": b.status,
        "assignedWorkerId": b.assigned_worker_id,
        "actualWorkerId": b.actual_worker_id,
        "paymentStatus": payment_status,
        "paymentMethod": receipt.method if receipt else (pending_report.method if pending_report else None),
        "paidDateIst": receipt.collected_date_ist.isoformat() if receipt else None,
        "collectorWorkerId": receipt.collector_worker_id if receipt else None,
        "createdDateIst": b.created_date_ist.isoformat(),
        "completedDateIst": b.completed_date_ist.isoformat() if b.completed_date_ist else None,
        "cancelledDateIst": b.cancelled_date_ist.isoformat() if b.cancelled_date_ist else None,
    }


def _load_bookings_with_payments(db: Session) -> list[Booking]:
    return (
        db.execute(
            select(Booking)
            .options(selectinload(Booking.receipt), selectinload(Booking.payment_reports))
            .order_by(Booking.booking_date.desc(), Booking.slot_minutes.asc())
        )
        .scalars()
        .all()
    )


def build_daily_report(db: Session, report_date: date) -> dict:
    all_bookings = _load_bookings_with_payments(db)

    new_requests = [b for b in all_bookings if b.created_date_ist == report_date]
    scheduled_bookings = [b for b in all_bookings if b.booking_date == report_date and b.status != "CANCELLED"]
    open_jobs = [
        b
        for b in all_bookings
        if b.booking_date == report_date
        and b.status in ("REQUESTED", "OFFERED", "CONFIRMED", "EN_ROUTE", "IN_PROGRESS")
    ]
    cancelled_bookings = [b for b in all_bookings if b.status == "CANCELLED" and b.cancelled_date_ist == report_date]
    completed_bookings = [b for b in all_bookings if b.status == "COMPLETED" and b.completed_date_ist == report_date]

    collection_bookings = [
        b for b in all_bookings if b.receipt is not None and b.receipt.collected_date_ist == report_date
    ]
    cash_paise = sum(b.receipt.amount_paise for b in collection_bookings if b.receipt and b.receipt.method == "CASH")
    upi_paise = sum(b.receipt.amount_paise for b in collection_bookings if b.receipt and b.receipt.method == "UPI")
    completed_value_paise = sum(b.price_paise for b in completed_bookings)

    # Outstanding unpaid balance on completed jobs as of end of report_date IST
    outstanding_bookings = [
        b
        for b in all_bookings
        if b.status == "COMPLETED"
        and b.completed_date_ist is not None
        and b.completed_date_ist <= report_date
        and (b.receipt is None or b.receipt.collected_date_ist > report_date)
    ]
    outstanding_paise = sum(b.price_paise for b in outstanding_bookings)

    return {
        "date": report_date.isoformat(),
        "timezone": "Asia/Kolkata",
        "operations": {
            "newRequests": len(new_requests),
            "scheduledVisits": len(scheduled_bookings),
            "openJobs": len(open_jobs),
            "cancellations": len(cancelled_bookings),
            "completedJobs": len(completed_bookings),
        },
        "money": {
            "completedServiceValuePaise": completed_value_paise,
            "completedServiceValue": completed_value_paise // 100,
            "cashReceivedPaise": cash_paise,
            "cashReceived": cash_paise // 100,
            "upiReceivedPaise": upi_paise,
            "upiReceived": upi_paise // 100,
            "totalCollectedPaise": cash_paise + upi_paise,
            "totalCollected": (cash_paise + upi_paise) // 100,
            "outstandingAsOfEndPaise": outstanding_paise,
            "outstandingAsOfEnd": outstanding_paise // 100,
        },
        "completedBookings": [serialize_booking_brief(b) for b in completed_bookings],
        "collectionBookings": [serialize_booking_brief(b) for b in collection_bookings],
        "scheduledBookings": [serialize_booking_brief(b) for b in scheduled_bookings],
        "outstandingBookings": [serialize_booking_brief(b) for b in outstanding_bookings],
        "cancelledBookings": [serialize_booking_brief(b) for b in cancelled_bookings],
    }


def build_monthly_report(db: Session, month_str: str, worker_id: str | None = None) -> dict:
    start_date, end_date = ist_month_bounds_date(month_str)
    all_bookings = _load_bookings_with_payments(db)
    workers = db.execute(select(Worker).order_by(Worker.name)).scalars().all()
    if worker_id:
        workers = [w for w in workers if w.id == worker_id]

    month_bookings = [
        b
        for b in all_bookings
        if start_date <= b.booking_date < end_date
        and (worker_id is None or b.actual_worker_id == worker_id or b.assigned_worker_id == worker_id)
    ]
    completed_in_month = [
        b
        for b in all_bookings
        if b.status == "COMPLETED"
        and b.completed_date_ist is not None
        and start_date <= b.completed_date_ist < end_date
        and (worker_id is None or b.actual_worker_id == worker_id)
    ]
    cancelled_in_month = [
        b
        for b in all_bookings
        if b.status == "CANCELLED"
        and b.cancelled_date_ist is not None
        and start_date <= b.cancelled_date_ist < end_date
        and (worker_id is None or b.assigned_worker_id == worker_id)
    ]

    receipts_in_month = db.execute(
        select(PaymentReceipt).where(
            PaymentReceipt.collected_date_ist >= start_date,
            PaymentReceipt.collected_date_ist < end_date,
        )
    ).scalars().all()
    if worker_id:
        receipts_in_month = [r for r in receipts_in_month if r.collector_worker_id == worker_id]

    cash_paise = sum(r.amount_paise for r in receipts_in_month if r.method == "CASH")
    upi_paise = sum(r.amount_paise for r in receipts_in_month if r.method == "UPI")
    completed_value_paise = sum(b.price_paise for b in completed_in_month)

    last_day_of_month = end_date - timedelta(days=1)
    outstanding_paise = sum(
        b.price_paise
        for b in all_bookings
        if b.status == "COMPLETED"
        and b.completed_date_ist is not None
        and b.completed_date_ist <= last_day_of_month
        and (b.receipt is None or b.receipt.collected_date_ist >= end_date)
        and (worker_id is None or b.actual_worker_id == worker_id)
    )

    # Monthly worker offer metrics (by sent_at converted to IST date)
    inv_rows = db.execute(select(DispatchInvitation)).scalars().all()
    month_invs = [
        inv for inv in inv_rows if start_date <= to_ist_date(inv.sent_at) < end_date
    ]

    worker_offers = []
    worker_delivery = []
    for w in workers:
        w_invs = [inv for inv in month_invs if inv.worker_id == w.id]
        accepted = sum(1 for inv in w_invs if inv.outcome == "ACCEPTED")
        declined = sum(1 for inv in w_invs if inv.outcome == "DECLINED")
        timed_out = sum(1 for inv in w_invs if inv.outcome == "TIMED_OUT")
        withdrawn = sum(1 for inv in w_invs if inv.outcome == "WITHDRAWN")
        taken_by_other = sum(1 for inv in w_invs if inv.outcome == "TAKEN_BY_OTHER")
        pending = sum(1 for inv in w_invs if inv.outcome == "PENDING")
        # Neutral outcomes (TAKEN_BY_OTHER, WITHDRAWN) and PENDING are excluded from denominator.
        denom = accepted + declined + timed_out
        acc_rate = round((accepted / denom) * 100.0, 1) if denom > 0 else None

        worker_offers.append(
            {
                "workerId": w.id,
                "workerName": w.name,
                "active": w.active,
                "offered": len(w_invs),
                "accepted": accepted,
                "declined": declined,
                "timedOut": timed_out,
                "withdrawn": withdrawn,
                "takenByOther": taken_by_other,
                "pending": pending,
                "acceptanceRate": acc_rate,
            }
        )

        # Delivery attribution: actual_worker_id by completed_date_ist
        w_completed = [b for b in completed_in_month if b.actual_worker_id == w.id]
        durations = []
        for b in w_completed:
            if b.actual_start_at and b.completed_at and b.completed_at >= b.actual_start_at:
                durations.append((b.completed_at - b.actual_start_at).total_seconds() / 60.0)
        avg_min = round(sum(durations) / len(durations), 1) if durations else None
        w_val_paise = sum(b.price_paise for b in w_completed)
        # Receipt attribution: collector_worker_id by collected_date_ist
        w_coll_paise = sum(r.amount_paise for r in receipts_in_month if r.collector_worker_id == w.id)

        worker_delivery.append(
            {
                "workerId": w.id,
                "workerName": w.name,
                "active": w.active,
                "jobsFinished": len(w_completed),
                "avgMinutesPerWash": avg_min,
                "completedValuePaise": w_val_paise,
                "completedValue": w_val_paise // 100,
                "paymentCollectedPaise": w_coll_paise,
                "paymentCollected": w_coll_paise // 100,
            }
        )

    # Service revenue breakdown
    service_map: dict[str, dict] = {}
    for b in month_bookings:
        entry = service_map.setdefault(
            b.service_id,
            {
                "serviceId": b.service_id,
                "serviceName": b.service_name,
                "bookingsCount": 0,
                "completedCount": 0,
                "completedValuePaise": 0,
            },
        )
        entry["bookingsCount"] += 1
    for b in completed_in_month:
        entry = service_map.setdefault(
            b.service_id,
            {
                "serviceId": b.service_id,
                "serviceName": b.service_name,
                "bookingsCount": 0,
                "completedCount": 0,
                "completedValuePaise": 0,
            },
        )
        entry["completedCount"] += 1
        entry["completedValuePaise"] += b.price_paise

    service_revenue = []
    for entry in service_map.values():
        share = (
            round((entry["completedValuePaise"] / completed_value_paise) * 100.0, 1)
            if completed_value_paise > 0
            else 0.0
        )
        service_revenue.append(
            {
                "serviceId": entry["serviceId"],
                "serviceName": entry["serviceName"],
                "bookingsCount": entry["bookingsCount"],
                "completedCount": entry["completedCount"],
                "completedValuePaise": entry["completedValuePaise"],
                "completedValue": entry["completedValuePaise"] // 100,
                "sharePercent": share,
            }
        )
    service_revenue.sort(key=lambda x: x["completedValuePaise"], reverse=True)

    return {
        "month": month_str,
        "timezone": "Asia/Kolkata",
        "totalBookings": len(month_bookings),
        "completedJobs": len(completed_in_month),
        "cancelledJobs": len(cancelled_in_month),
        "completedValuePaise": completed_value_paise,
        "completedValue": completed_value_paise // 100,
        "cashCollectedPaise": cash_paise,
        "cashCollected": cash_paise // 100,
        "upiCollectedPaise": upi_paise,
        "upiCollected": upi_paise // 100,
        "totalCollectedPaise": cash_paise + upi_paise,
        "totalCollected": (cash_paise + upi_paise) // 100,
        "outstandingAmountPaise": outstanding_paise,
        "outstandingAmount": outstanding_paise // 100,
        "workerOffers": worker_offers,
        "workerDelivery": worker_delivery,
        "serviceRevenue": service_revenue,
    }


def daily_report_to_csv(report: dict) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["BRIGHT Daily Report (IST)", sanitize_csv_cell(report["date"])])
    writer.writerow(["Metric", "Value"])
    ops = report["operations"]
    money = report["money"]
    writer.writerow(["New Requests", ops["newRequests"]])
    writer.writerow(["Scheduled Visits", ops["scheduledVisits"]])
    writer.writerow(["Open Jobs", ops["openJobs"]])
    writer.writerow(["Cancellations", ops["cancellations"]])
    writer.writerow(["Completed Jobs", ops["completedJobs"]])
    writer.writerow(["Completed Service Value (INR)", money["completedServiceValue"]])
    writer.writerow(["Cash Received (INR)", money["cashReceived"]])
    writer.writerow(["UPI Received (INR)", money["upiReceived"]])
    writer.writerow(["Total Collected (INR)", money["totalCollected"]])
    writer.writerow(["Outstanding As Of End (INR)", money["outstandingAsOfEnd"]])
    writer.writerow([])
    writer.writerow(["Section", "Reference", "Service", "Vehicle", "Locality", "Amount (INR)", "Payment Status", "Method"])
    for section_key, label in (
        ("completedBookings", "Completed"),
        ("collectionBookings", "Collected"),
        ("outstandingBookings", "Outstanding"),
        ("cancelledBookings", "Cancelled"),
    ):
        for row in report[section_key]:
            writer.writerow(
                [
                    label,
                    sanitize_csv_cell(row["id"]),
                    sanitize_csv_cell(row["serviceName"]),
                    sanitize_csv_cell(row["vehicleModel"]),
                    sanitize_csv_cell(row["locality"]),
                    row["amountInr"],
                    sanitize_csv_cell(row["paymentStatus"]),
                    sanitize_csv_cell(row["paymentMethod"] or ""),
                ]
            )
    return buf.getvalue()


def monthly_report_to_csv(report: dict) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["BRIGHT Monthly Report (IST)", sanitize_csv_cell(report["month"])])
    writer.writerow(["Total Bookings", report["totalBookings"]])
    writer.writerow(["Completed Jobs", report["completedJobs"]])
    writer.writerow(["Cancelled Jobs", report["cancelledJobs"]])
    writer.writerow(["Completed Value (INR)", report["completedValue"]])
    writer.writerow(["Cash Collected (INR)", report["cashCollected"]])
    writer.writerow(["UPI Collected (INR)", report["upiCollected"]])
    writer.writerow(["Total Collected (INR)", report["totalCollected"]])
    writer.writerow(["Outstanding Amount (INR)", report["outstandingAmount"]])
    writer.writerow([])
    writer.writerow(
        ["Worker", "Offered", "Accepted", "Declined", "Timed Out", "Withdrawn", "Taken By Other", "Pending", "Acceptance Rate %"]
    )
    for w in report["workerOffers"]:
        writer.writerow(
            [
                sanitize_csv_cell(w["workerName"]),
                w["offered"],
                w["accepted"],
                w["declined"],
                w["timedOut"],
                w["withdrawn"],
                w["takenByOther"],
                w["pending"],
                "" if w["acceptanceRate"] is None else w["acceptanceRate"],
            ]
        )
    writer.writerow([])
    writer.writerow(["Worker", "Jobs Finished", "Avg Minutes", "Completed Value (INR)", "Payment Collected (INR)"])
    for d in report["workerDelivery"]:
        writer.writerow(
            [
                sanitize_csv_cell(d["workerName"]),
                d["jobsFinished"],
                "" if d["avgMinutesPerWash"] is None else d["avgMinutesPerWash"],
                d["completedValue"],
                d["paymentCollected"],
            ]
        )
    return buf.getvalue()
