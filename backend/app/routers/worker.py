"""Worker-scoped API endpoints (/api/worker/*)."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import db_now, get_db
from app.dispatch import accept_invitation, add_event, add_notification, decline_invitation, reconcile_expired_rounds
from app.models import (
    Booking,
    BookingChecklistItem,
    BookingIssue,
    DispatchInvitation,
    DispatchRound,
    Notification,
    PaymentReport,
    ServiceArea,
    StaffAccount,
    Worker,
)
from app.security import (
    canonical_request_hash,
    lookup_idempotency,
    new_id,
    require_worker,
    store_idempotency,
)
from app.serializers import (
    serialize_notification,
    serialize_worker_active_visit,
    serialize_worker_job_summary,
    serialize_worker_offer,
    serialize_worker_profile,
)
from app.time_utils import to_ist_date

router = APIRouter(prefix="/api/worker", tags=["worker"])


class DeclineOfferRequest(BaseModel):
    reason: str = Field(..., min_length=2, max_length=240)


class ChecklistToggleRequest(BaseModel):
    completed: bool


class IssueCreateRequest(BaseModel):
    type: Literal["NO_ACCESS", "CUSTOMER_ABSENT", "WEATHER", "MISSING_UTILITIES", "OTHER"]
    note: str = Field(..., min_length=2, max_length=500)


class IssueUpdateRequest(BaseModel):
    type: Literal["NO_ACCESS", "CUSTOMER_ABSENT", "WEATHER", "MISSING_UTILITIES", "OTHER"] | None = None
    note: str | None = Field(default=None, min_length=2, max_length=500)


class FinishJobRequest(BaseModel):
    serviceNotes: str | None = Field(default=None, max_length=600)


class WorkerPaymentReportRequest(BaseModel):
    method: Literal["CASH", "UPI"]
    note: str | None = Field(default=None, max_length=300)


def _area_name_map(db: Session) -> dict[str, str]:
    rows = db.execute(select(ServiceArea.id, ServiceArea.name)).all()
    return {r.id: r.name for r in rows}


def _load_worker_booking_for_update(db: Session, booking_id: str, worker: Worker) -> Booking:
    b = db.execute(
        select(Booking)
        .options(
            selectinload(Booking.checklist_items),
            selectinload(Booking.issues),
            selectinload(Booking.receipt),
            selectinload(Booking.payment_reports),
        )
        .where(Booking.id == booking_id)
        .with_for_update()
    ).scalar_one_or_none()
    if not b:
        raise HTTPException(status_code=404, detail={"code": "JOB_NOT_FOUND", "message": "Job not found."})
    if b.assigned_worker_id != worker.id and b.actual_worker_id != worker.id:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You do not have access to this job."})
    return b


@router.get("/me")
def worker_me(
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    account, worker = auth
    reconcile_expired_rounds(db)
    db.commit()
    w = db.execute(
        select(Worker)
        .options(selectinload(Worker.area_links), selectinload(Worker.leaves))
        .where(Worker.id == worker.id)
    ).scalar_one()
    now = db_now(db)
    return serialize_worker_profile(w, account.email, _area_name_map(db), now, avatar_url=account.avatar_url)


@router.get("/offers")
def worker_offers(
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    reconcile_expired_rounds(db)
    db.commit()
    now = db_now(db)
    rows = db.execute(
        select(DispatchInvitation, Booking)
        .join(DispatchRound, DispatchInvitation.round_id == DispatchRound.id)
        .join(Booking, DispatchInvitation.booking_id == Booking.id)
        .where(
            DispatchInvitation.worker_id == worker.id,
            DispatchInvitation.outcome == "PENDING",
            DispatchRound.status == "OPEN",
            DispatchRound.expires_at > now,
            Booking.status == "OFFERED",
        )
        .order_by(DispatchRound.expires_at.asc())
    ).all()
    return {
        "offers": [serialize_worker_offer(inv, b, now) for inv, b in rows],
        "serverNow": now.isoformat(),
    }


@router.post("/offers/{invitation_id}/accept")
def worker_accept_offer(
    invitation_id: str,
    x_idempotency_key: str | None = Header(default=None),
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    idem_key = (x_idempotency_key or "").strip() or None
    req_hash = canonical_request_hash({"invitationId": invitation_id, "workerId": worker.id})
    if idem_key:
        cached = lookup_idempotency(db, "worker_accept", worker.id, idem_key, req_hash)
        if cached:
            code, body = cached
            return JSONResponse(status_code=code, content=body)

    booking, _, _ = accept_invitation(db, invitation_id, worker)
    now = db_now(db)
    loaded = db.execute(
        select(Booking)
        .options(
            selectinload(Booking.checklist_items),
            selectinload(Booking.issues),
            selectinload(Booking.receipt),
            selectinload(Booking.payment_reports),
        )
        .where(Booking.id == booking.id)
    ).scalar_one()
    body = serialize_worker_active_visit(loaded, now)
    store_idempotency(db, "worker_accept", worker.id, idem_key, req_hash, 200, body)
    db.commit()
    return body


@router.post("/offers/{invitation_id}/decline")
def worker_decline_offer(
    invitation_id: str,
    payload: DeclineOfferRequest,
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    booking, rnd, inv = decline_invitation(db, invitation_id, worker, payload.reason)
    db.commit()
    return {
        "ok": True,
        "invitationId": inv.id,
        "outcome": inv.outcome,
        "roundClosed": rnd.status != "OPEN",
        "bookingId": booking.id,
    }


@router.get("/jobs")
def worker_jobs(
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    reconcile_expired_rounds(db)
    db.commit()
    now = db_now(db)
    bookings = (
        db.execute(
            select(Booking)
            .options(
                selectinload(Booking.issues),
                selectinload(Booking.receipt),
                selectinload(Booking.payment_reports),
            )
            .where(
                Booking.assigned_worker_id == worker.id,
                Booking.status.in_(("CONFIRMED", "EN_ROUTE", "IN_PROGRESS")),
            )
            .order_by(Booking.booking_date.asc(), Booking.slot_minutes.asc())
        )
        .scalars()
        .all()
    )
    return {
        "jobs": [serialize_worker_job_summary(b, now) for b in bookings],
        "serverNow": now.isoformat(),
        "todayIst": to_ist_date(now).isoformat(),
    }


@router.get("/jobs/{booking_id}")
def worker_job_detail(
    booking_id: str,
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    b = db.execute(
        select(Booking)
        .options(
            selectinload(Booking.checklist_items),
            selectinload(Booking.issues),
            selectinload(Booking.receipt),
            selectinload(Booking.payment_reports),
        )
        .where(Booking.id == booking_id)
    ).scalar_one_or_none()
    if not b:
        raise HTTPException(status_code=404, detail={"code": "JOB_NOT_FOUND", "message": "This visit is no longer available."})

    now = db_now(db)
    # Full private visit details ONLY for currently assigned worker while visit is active.
    if b.assigned_worker_id == worker.id and b.status in ("CONFIRMED", "EN_ROUTE", "IN_PROGRESS"):
        return serialize_worker_active_visit(b, now)

    # Actual performer can view redacted summary after completion to report cash/UPI.
    if b.status == "COMPLETED" and b.actual_worker_id == worker.id:
        summary = serialize_worker_job_summary(b, now)
        summary["redacted"] = True
        return summary

    # Reassigned, cancelled, or another worker's job: zero private data!
    raise HTTPException(
        status_code=403,
        detail={"code": "JOB_ACCESS_REVOKED", "message": "You no longer have access to this visit."},
    )


@router.post("/jobs/{booking_id}/travel")
def worker_start_travel(
    booking_id: str,
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    b = _load_worker_booking_for_update(db, booking_id, worker)
    if b.assigned_worker_id != worker.id:
        raise HTTPException(status_code=403, detail={"code": "JOB_ACCESS_REVOKED", "message": "Visit is no longer assigned to you."})
    if b.status != "CONFIRMED":
        raise HTTPException(status_code=409, detail={"code": "INVALID_STATE", "message": f"Cannot start travel while status is {b.status}."})

    now = db_now(db)
    b.status = "EN_ROUTE"
    b.en_route_at = now
    add_event(db, b.id, "WORKER", worker.name, "Started travel to customer location", "CONFIRMED", "EN_ROUTE", tone="info", created_at=now)
    db.commit()
    return serialize_worker_active_visit(b, now)


@router.post("/jobs/{booking_id}/start")
def worker_start_wash(
    booking_id: str,
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    b = _load_worker_booking_for_update(db, booking_id, worker)
    if b.assigned_worker_id != worker.id:
        raise HTTPException(status_code=403, detail={"code": "JOB_ACCESS_REVOKED", "message": "Visit is no longer assigned to you."})
    if b.status != "EN_ROUTE":
        raise HTTPException(status_code=409, detail={"code": "INVALID_STATE", "message": "Start travel before starting the wash."})

    now = db_now(db)
    b.status = "IN_PROGRESS"
    b.actual_start_at = now
    b.actual_worker_id = worker.id
    add_event(db, b.id, "WORKER", worker.name, "Started wash service", "EN_ROUTE", "IN_PROGRESS", tone="gold", created_at=now)
    db.commit()
    return serialize_worker_active_visit(b, now)


@router.put("/jobs/{booking_id}/checklist/{item_key}")
def worker_toggle_checklist(
    booking_id: str,
    item_key: str,
    payload: ChecklistToggleRequest,
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    b = _load_worker_booking_for_update(db, booking_id, worker)
    if b.assigned_worker_id != worker.id or b.status != "IN_PROGRESS":
        raise HTTPException(
            status_code=409,
            detail={"code": "INVALID_STATE", "message": "Checklist can only be updated while the wash is in progress."},
        )
    item = next((i for i in b.checklist_items if i.item_key == item_key), None)
    if not item:
        raise HTTPException(status_code=404, detail={"code": "CHECKLIST_ITEM_NOT_FOUND", "message": "Checklist item not found."})

    now = db_now(db)
    item.completed = payload.completed
    item.completed_at = now if payload.completed else None
    item.completed_by_worker_id = worker.id if payload.completed else None
    db.commit()
    return {
        "ok": True,
        "itemKey": item.item_key,
        "completed": item.completed,
        "completedCount": sum(1 for i in b.checklist_items if i.completed),
        "totalCount": len(b.checklist_items),
    }


@router.post("/jobs/{booking_id}/issues", status_code=201)
def worker_create_issue(
    booking_id: str,
    payload: IssueCreateRequest,
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    b = _load_worker_booking_for_update(db, booking_id, worker)
    if b.assigned_worker_id != worker.id or b.status not in ("CONFIRMED", "EN_ROUTE", "IN_PROGRESS"):
        raise HTTPException(status_code=409, detail={"code": "INVALID_STATE", "message": "Cannot report an issue on this visit."})

    now = db_now(db)
    issue = BookingIssue(
        id=new_id("iss"),
        booking_id=b.id,
        worker_id=worker.id,
        issue_type=payload.type,
        note=payload.note.strip(),
        resolved=False,
        created_at=now,
        updated_at=now,
    )
    db.add(issue)
    add_event(
        db,
        b.id,
        "WORKER",
        worker.name,
        f"Reported issue: {payload.type.replace('_', ' ')}",
        detail=issue.note,
        tone="error",
        created_at=now,
    )
    add_notification(
        db,
        recipient_role="ADMIN",
        booking_id=b.id,
        title=f"Issue reported · {b.id}",
        subtitle=f"{worker.name}: {issue.note[:120]}",
        category="ISSUE",
        severity="error",
    )
    db.commit()
    return {
        "id": issue.id,
        "type": issue.issue_type,
        "note": issue.note,
        "resolved": issue.resolved,
        "createdAtIso": issue.created_at.isoformat(),
        "updatedAtIso": issue.updated_at.isoformat(),
    }


@router.patch("/jobs/{booking_id}/issues/{issue_id}")
def worker_update_issue(
    booking_id: str,
    issue_id: str,
    payload: IssueUpdateRequest,
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    b = _load_worker_booking_for_update(db, booking_id, worker)
    issue = next((i for i in b.issues if i.id == issue_id), None)
    if not issue or issue.worker_id != worker.id:
        raise HTTPException(status_code=404, detail={"code": "ISSUE_NOT_FOUND", "message": "Issue not found."})
    if payload.type is not None:
        issue.issue_type = payload.type
    if payload.note is not None:
        issue.note = payload.note.strip()
    issue.updated_at = db_now(db)
    db.commit()
    return {
        "id": issue.id,
        "type": issue.issue_type,
        "note": issue.note,
        "resolved": issue.resolved,
        "updatedAtIso": issue.updated_at.isoformat(),
    }


@router.post("/jobs/{booking_id}/finish")
def worker_finish_job(
    booking_id: str,
    payload: FinishJobRequest,
    x_idempotency_key: str | None = Header(default=None),
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    idem_key = (x_idempotency_key or "").strip() or None
    req_hash = canonical_request_hash({"bookingId": booking_id, "workerId": worker.id, "notes": payload.serviceNotes})
    if idem_key:
        cached = lookup_idempotency(db, "worker_finish", worker.id, idem_key, req_hash)
        if cached:
            code, body = cached
            return JSONResponse(status_code=code, content=body)

    b = _load_worker_booking_for_update(db, booking_id, worker)
    if b.assigned_worker_id != worker.id:
        raise HTTPException(status_code=403, detail={"code": "JOB_ACCESS_REVOKED", "message": "Visit is no longer assigned to you."})
    if b.status == "COMPLETED":
        raise HTTPException(status_code=409, detail={"code": "ALREADY_COMPLETED", "message": "This wash is already completed."})
    if b.status != "IN_PROGRESS":
        raise HTTPException(status_code=409, detail={"code": "INVALID_STATE", "message": "Start the wash before finishing."})

    # Require EVERY checklist item saved as completed.
    incomplete = [i.label for i in b.checklist_items if not i.completed]
    if incomplete or len(b.checklist_items) == 0:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "CHECKLIST_INCOMPLETE",
                "message": f"Complete all checklist items before finishing ({len(incomplete)} remaining).",
                "incompleteItems": incomplete,
            },
        )

    now = db_now(db)
    b.status = "COMPLETED"
    b.actual_worker_id = worker.id
    b.completed_at = now
    b.completed_date_ist = to_ist_date(now)
    if payload.serviceNotes and payload.serviceNotes.strip():
        b.service_notes = payload.serviceNotes.strip()

    # NOTE: Reservation stays ACTIVE through the travel buffer for this worker!
    add_event(
        db,
        b.id,
        "WORKER",
        worker.name,
        "Completed wash with full checklist",
        "IN_PROGRESS",
        "COMPLETED",
        detail=f"{len(b.checklist_items)}/{len(b.checklist_items)} checklist items verified.",
        tone="success",
        created_at=now,
    )
    add_notification(
        db,
        recipient_role="ADMIN",
        booking_id=b.id,
        title=f"Wash completed · {b.id}",
        subtitle=f"{worker.name} finished {b.service_name}. Payment status separate.",
        category="DISPATCH",
        severity="success",
    )

    body = serialize_worker_job_summary(b, now)
    body["redacted"] = True
    store_idempotency(db, "worker_finish", worker.id, idem_key, req_hash, 200, body)
    db.commit()
    return body


@router.post("/jobs/{booking_id}/payment-report", status_code=201)
def worker_report_payment(
    booking_id: str,
    payload: WorkerPaymentReportRequest,
    x_idempotency_key: str | None = Header(default=None),
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    idem_key = (x_idempotency_key or "").strip() or None
    req_hash = canonical_request_hash({"bookingId": booking_id, "method": payload.method, "note": payload.note})
    if idem_key:
        cached = lookup_idempotency(db, "worker_pay_report", worker.id, idem_key, req_hash)
        if cached:
            code, body = cached
            return JSONResponse(status_code=code, content=body)

    b = _load_worker_booking_for_update(db, booking_id, worker)
    if b.actual_worker_id != worker.id or b.status != "COMPLETED":
        raise HTTPException(
            status_code=409,
            detail={"code": "PAYMENT_REPORT_NOT_ALLOWED", "message": "Only the performing worker can report payment on a completed wash."},
        )
    if b.receipt is not None:
        raise HTTPException(status_code=409, detail={"code": "ALREADY_PAID", "message": "Payment is already confirmed by Admin."})
    existing_pending = next((pr for pr in b.payment_reports if pr.status == "PENDING_REVIEW"), None)
    if existing_pending:
        raise HTTPException(
            status_code=409,
            detail={"code": "ALREADY_REPORTED", "message": "A payment report is already pending Admin review."},
        )

    now = db_now(db)
    report = PaymentReport(
        id=new_id("prep"),
        booking_id=b.id,
        worker_id=worker.id,
        method=payload.method,
        amount_paise=b.price_paise,
        note=(payload.note or "").strip()[:300] or None,
        status="PENDING_REVIEW",
        created_at=now,
    )
    db.add(report)
    add_event(
        db,
        b.id,
        "WORKER",
        worker.name,
        f"Reported {payload.method} collection for Admin review",
        detail=f"Amount: ₹{b.price_paise // 100} (not yet confirmed)",
        tone="gold",
        created_at=now,
    )
    add_notification(
        db,
        recipient_role="ADMIN",
        booking_id=b.id,
        title=f"Payment report pending · {b.id}",
        subtitle=f"{worker.name} reported ₹{b.price_paise // 100} ({payload.method}). Review to confirm.",
        category="PAYMENT",
        severity="info",
    )
    body = {
        "id": report.id,
        "bookingId": b.id,
        "method": report.method,
        "amountPaise": report.amount_paise,
        "amountInr": report.amount_paise // 100,
        "note": report.note,
        "status": report.status,
        "createdAtIso": now.isoformat(),
    }
    store_idempotency(db, "worker_pay_report", worker.id, idem_key, req_hash, 201, body)
    db.commit()
    return body


@router.get("/history")
def worker_history(
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    now = db_now(db)
    bookings = (
        db.execute(
            select(Booking)
            .options(
                selectinload(Booking.issues),
                selectinload(Booking.receipt),
                selectinload(Booking.payment_reports),
            )
            .where(Booking.actual_worker_id == worker.id, Booking.status == "COMPLETED")
            .order_by(Booking.completed_at.desc())
        )
        .scalars()
        .all()
    )
    return {
        "history": [serialize_worker_job_summary(b, now) for b in bookings],
        "serverNow": now.isoformat(),
    }


@router.get("/payment-reports")
def worker_payment_reports(
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    rows = db.execute(
        select(PaymentReport, Booking)
        .join(Booking, PaymentReport.booking_id == Booking.id)
        .where(PaymentReport.worker_id == worker.id)
        .order_by(PaymentReport.created_at.desc())
    ).all()
    return {
        "reports": [
            {
                "id": pr.id,
                "bookingId": pr.booking_id,
                "serviceName": b.service_name,
                "locality": b.locality,
                "bookingDate": b.booking_date.isoformat(),
                "method": pr.method,
                "amountPaise": pr.amount_paise,
                "amountInr": pr.amount_paise // 100,
                "note": pr.note,
                "status": pr.status,
                "createdAtIso": pr.created_at.isoformat(),
            }
            for pr, b in rows
        ]
    }


@router.get("/notifications")
def worker_notifications(
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    rows = (
        db.execute(
            select(Notification)
            .where(Notification.recipient_role == "WORKER", Notification.recipient_worker_id == worker.id)
            .order_by(Notification.created_at.desc())
            .limit(80)
        )
        .scalars()
        .all()
    )
    return {"notifications": [serialize_notification(n) for n in rows]}


@router.post("/notifications/{notification_id}/read")
def worker_mark_notification_read(
    notification_id: str,
    auth: tuple[StaffAccount, Worker] = Depends(require_worker),
    db: Session = Depends(get_db),
):
    _, worker = auth
    n = db.execute(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.recipient_role == "WORKER",
            Notification.recipient_worker_id == worker.id,
        )
    ).scalar_one_or_none()
    if n:
        n.read = True
        db.commit()
    return {"ok": True}
