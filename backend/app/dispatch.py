"""Shared nearby-worker broadcast dispatch engine for BRIGHT."""
from __future__ import annotations

from datetime import datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.capacity import (
    acquire_capacity_lock,
    check_worker_eligibility,
    get_company_settings,
    get_eligibility_preview,
)
from app.db import db_now
from app.models import (
    Booking,
    BookingEvent,
    DispatchInvitation,
    DispatchRound,
    Notification,
    StaffAccount,
    Worker,
    WorkerReservation,
)
from app.security import new_id
from app.time_utils import make_tstzrange


def add_event(
    db: Session,
    booking_id: str,
    actor_type: str,
    actor_name: str,
    action: str,
    prior_state: str | None = None,
    new_state: str | None = None,
    detail: str | None = None,
    tone: str = "neutral",
    created_at: datetime | None = None,
) -> BookingEvent:
    ev = BookingEvent(
        id=new_id("ev"),
        booking_id=booking_id,
        actor_type=actor_type,
        actor_name=actor_name,
        action=action,
        prior_state=prior_state,
        new_state=new_state,
        detail=detail,
        tone=tone,
    )
    if created_at is not None:
        ev.created_at = created_at
    db.add(ev)
    return ev


def add_notification(
    db: Session,
    recipient_role: str,
    title: str,
    subtitle: str,
    category: str = "DISPATCH",
    severity: str = "info",
    booking_id: str | None = None,
    recipient_worker_id: str | None = None,
) -> Notification:
    n = Notification(
        id=new_id("ntf"),
        recipient_role=recipient_role,
        recipient_worker_id=recipient_worker_id,
        booking_id=booking_id,
        title=title,
        subtitle=subtitle,
        category=category,
        severity=severity,
        read=False,
    )
    db.add(n)
    return n


def reconcile_expired_rounds(
    db: Session,
    now_ts: datetime | None = None,
    booking_id: str | None = None,
) -> int:
    """Expire overdue OPEN dispatch rounds using authoritative PostgreSQL time.

    Marks ONLY PENDING invitations as TIMED_OUT; preserves earlier DECLINED outcomes.
    Returns number of rounds expired.
    """
    now = now_ts or db_now(db)
    query = select(DispatchRound).where(
        DispatchRound.status == "OPEN",
        DispatchRound.expires_at <= now,
    )
    if booking_id:
        query = query.where(DispatchRound.booking_id == booking_id)
    expired_rounds = db.execute(query.order_by(DispatchRound.id).with_for_update(skip_locked=True)).scalars().all()
    if not expired_rounds:
        return 0

    count = 0
    for rnd in expired_rounds:
        booking = db.execute(
            select(Booking).where(Booking.id == rnd.booking_id).with_for_update()
        ).scalar_one_or_none()
        invitations = db.execute(
            select(DispatchInvitation).where(DispatchInvitation.round_id == rnd.id).with_for_update()
        ).scalars().all()

        timed_out_count = 0
        for inv in invitations:
            if inv.outcome == "PENDING":
                inv.outcome = "TIMED_OUT"
                inv.responded_at = now
                inv.reason = inv.reason or "Offer window expired"
                timed_out_count += 1

        rnd.status = "EXPIRED"
        rnd.closed_at = now

        if booking and booking.status == "OFFERED":
            booking.status = "REQUESTED"
            booking.needs_reassignment = True
            add_event(
                db,
                booking.id,
                actor_type="SYSTEM",
                actor_name="Dispatch Timer",
                action=f"Round {rnd.round_number} expired — returned to queue",
                prior_state="OFFERED",
                new_state="REQUESTED",
                detail=f"{timed_out_count} unanswered invitation(s) timed out.",
                tone="warning",
                created_at=now,
            )
            add_notification(
                db,
                recipient_role="ADMIN",
                title=f"Offer expired · {booking.id}",
                subtitle=f"Round {rnd.round_number} expired ({timed_out_count} timed out). Rebroadcast needed.",
                category="DISPATCH",
                severity="warning",
                booking_id=booking.id,
            )
        count += 1

    db.flush()
    return count


def broadcast_round(
    db: Session,
    booking_id: str,
    admin_account: StaffAccount,
    worker_ids: list[str] | None = None,
) -> tuple[DispatchRound, list[DispatchInvitation]]:
    """Broadcast one shared dispatch round to eligible nearby workers."""
    booking_peek = db.execute(select(Booking.id, Booking.booking_date).where(Booking.id == booking_id)).first()
    if not booking_peek:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "BOOKING_NOT_FOUND", "message": "Booking not found."},
        )

    acquire_capacity_lock(db, booking_peek.booking_date)
    booking = db.execute(select(Booking).where(Booking.id == booking_id).with_for_update()).scalar_one()

    now = db_now(db)
    reconcile_expired_rounds(db, now_ts=now, booking_id=booking.id)

    if booking.status in ("COMPLETED", "CANCELLED", "EN_ROUTE", "IN_PROGRESS"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "INVALID_STATE",
                "message": f"Cannot broadcast a round while booking is {booking.status}.",
            },
        )
    if booking.status == "OFFERED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "ROUND_ALREADY_OPEN",
                "message": "An active dispatch round is already open. Withdraw it before rebroadcasting.",
            },
        )
    if booking.status == "CONFIRMED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "ALREADY_ASSIGNED",
                "message": "Booking is already confirmed. Use Reassign before travel to open a new round.",
            },
        )

    preview = get_eligibility_preview(db, booking)
    selected_set = set(worker_ids) if worker_ids else None
    eligible = [
        row for row in preview if row["eligible"] and (selected_set is None or row["workerId"] in selected_set)
    ]

    if not eligible:
        add_notification(
            db,
            recipient_role="ADMIN",
            title=f"No eligible workers · {booking.id}",
            subtitle=f"No active worker qualifies for {booking.locality} at this slot.",
            category="DISPATCH",
            severity="error",
            booking_id=booking.id,
        )
        db.flush()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "NO_ELIGIBLE_WORKERS",
                "message": "No eligible nearby workers are available for this slot and area.",
                "eligibility": preview,
            },
        )

    settings = get_company_settings(db)
    expiry_minutes = max(1, settings.offer_expiry_minutes)
    max_round = db.execute(
        select(func.coalesce(func.max(DispatchRound.round_number), 0)).where(DispatchRound.booking_id == booking.id)
    ).scalar_one()
    rnd = DispatchRound(
        id=new_id("rnd"),
        booking_id=booking.id,
        round_number=int(max_round) + 1,
        status="OPEN",
        sent_at=now,
        expires_at=now + timedelta(minutes=expiry_minutes),
        created_by_account_id=admin_account.id,
    )
    db.add(rnd)
    db.flush()

    invitations: list[DispatchInvitation] = []
    for row in eligible:
        inv = DispatchInvitation(
            id=new_id("inv"),
            round_id=rnd.id,
            booking_id=booking.id,
            worker_id=row["workerId"],
            outcome="PENDING",
            sent_at=now,
            expires_at=rnd.expires_at,
        )
        db.add(inv)
        invitations.append(inv)
        add_notification(
            db,
            recipient_role="WORKER",
            recipient_worker_id=row["workerId"],
            booking_id=booking.id,
            title=f"New nearby offer · {booking.service_name}",
            subtitle=f"{booking.locality} · Respond within {expiry_minutes} min.",
            category="DISPATCH",
            severity="warning",
        )

    booking.status = "OFFERED"
    booking.needs_reassignment = False
    add_event(
        db,
        booking.id,
        actor_type="ADMIN",
        actor_name=admin_account.name,
        action=f"Broadcast round {rnd.round_number} to {len(invitations)} eligible worker(s)",
        prior_state="REQUESTED",
        new_state="OFFERED",
        detail=f"Shared {expiry_minutes}-minute response window.",
        tone="gold",
        created_at=now,
    )
    db.flush()
    return rnd, invitations


def accept_invitation(
    db: Session,
    invitation_id: str,
    worker: Worker,
) -> tuple[Booking, DispatchRound, DispatchInvitation]:
    """Atomically accept a shared dispatch invitation.

    Lock order (canonical):
      1. Capacity advisory lock for booking_date
      2. Booking row FOR UPDATE
      3. DispatchRound row FOR UPDATE
      4. DispatchInvitation row FOR UPDATE
      5. Worker row FOR UPDATE
    """
    inv_peek = db.execute(
        select(
            DispatchInvitation.id,
            DispatchInvitation.booking_id,
            DispatchInvitation.round_id,
            DispatchInvitation.worker_id,
        ).where(DispatchInvitation.id == invitation_id)
    ).first()
    if not inv_peek:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "OFFER_NOT_FOUND", "message": "This offer does not exist."},
        )
    if inv_peek.worker_id != worker.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "You do not have access to this invitation."},
        )

    booking_date_row = db.execute(
        select(Booking.booking_date).where(Booking.id == inv_peek.booking_id)
    ).first()
    if not booking_date_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "BOOKING_NOT_FOUND", "message": "Booking not found."},
        )

    # 1. Capacity lock
    acquire_capacity_lock(db, booking_date_row.booking_date)
    # 2. Booking lock
    booking = db.execute(select(Booking).where(Booking.id == inv_peek.booking_id).with_for_update()).scalar_one()
    # 3. Round lock
    rnd = db.execute(select(DispatchRound).where(DispatchRound.id == inv_peek.round_id).with_for_update()).scalar_one()
    # 4. Invitation lock
    invitation = db.execute(
        select(DispatchInvitation).where(DispatchInvitation.id == invitation_id).with_for_update()
    ).scalar_one()
    # 5. Worker lock
    locked_worker = db.execute(select(Worker).where(Worker.id == worker.id).with_for_update()).scalar_one()

    now = db_now(db)
    if rnd.status == "OPEN" and rnd.expires_at <= now:
        reconcile_expired_rounds(db, now_ts=now, booking_id=booking.id)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "EXPIRED", "message": "This offer window has expired."},
        )

    if booking.status == "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "BOOKING_CANCELLED", "message": "This booking was cancelled."},
        )
    if invitation.outcome == "TAKEN_BY_OTHER" or rnd.status == "CLAIMED":
        # Safe neutral 409 — NEVER reveal winner identity or customer PII.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "ALREADY_CLAIMED", "message": "Another worker accepted this wash."},
        )
    if invitation.outcome == "WITHDRAWN" or rnd.status == "WITHDRAWN":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "WITHDRAWN", "message": "Dispatch withdrew this offer."},
        )
    if invitation.outcome == "TIMED_OUT" or rnd.status == "EXPIRED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "EXPIRED", "message": "This offer window has expired."},
        )
    if invitation.outcome == "DECLINED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "ALREADY_DECLINED", "message": "You already declined this offer."},
        )
    if invitation.outcome != "PENDING" or rnd.status != "OPEN" or booking.status != "OFFERED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "OFFER_UNAVAILABLE", "message": "This offer is no longer available."},
        )

    elig = check_worker_eligibility(
        db,
        worker=locked_worker,
        booking_date=booking.booking_date,
        slot_minutes=booking.slot_minutes,
        duration_minutes=booking.duration_minutes,
        buffer_minutes=booking.travel_buffer_minutes,
        service_area_id=booking.service_area_id,
        ignore_booking_id=booking.id,
    )
    if not elig.eligible:
        err_code = "SLOT_CONFLICT" if elig.code == "OVERLAP" else "NO_LONGER_ELIGIBLE"
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": err_code, "message": elig.reason},
        )

    # Create active reservation inside savepoint so DB constraint violations map cleanly.
    reservation = WorkerReservation(
        id=new_id("res"),
        booking_id=booking.id,
        worker_id=locked_worker.id,
        reserved_range=make_tstzrange(booking.scheduled_start_utc, booking.buffered_end_utc),
        active=True,
    )
    try:
        with db.begin_nested():
            db.add(reservation)
            db.flush()
    except IntegrityError as exc:
        orig_code = getattr(exc.orig, "sqlstate", None) or getattr(exc.orig, "pgcode", None)
        if orig_code == "23P01":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "SLOT_CONFLICT", "message": "You already have an overlapping wash reserved."},
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "ALREADY_CLAIMED", "message": "Another worker accepted this wash."},
        ) from exc

    # Lock all invitations in the round and mark other PENDING ones TAKEN_BY_OTHER.
    other_invs = (
        db.execute(
            select(DispatchInvitation)
            .where(DispatchInvitation.round_id == rnd.id, DispatchInvitation.id != invitation.id)
            .order_by(DispatchInvitation.id)
            .with_for_update()
        )
        .scalars()
        .all()
    )
    for other in other_invs:
        if other.outcome == "PENDING":
            other.outcome = "TAKEN_BY_OTHER"
            other.responded_at = now
            other.reason = "Another worker accepted this wash"

    invitation.outcome = "ACCEPTED"
    invitation.responded_at = now
    rnd.status = "CLAIMED"
    rnd.closed_at = now
    rnd.winning_invitation_id = invitation.id
    rnd.winning_worker_id = locked_worker.id

    booking.status = "CONFIRMED"
    booking.assigned_worker_id = locked_worker.id
    booking.needs_reassignment = False

    add_event(
        db,
        booking.id,
        actor_type="WORKER",
        actor_name=locked_worker.name,
        action=f"Accepted round {rnd.round_number} offer — booking confirmed",
        prior_state="OFFERED",
        new_state="CONFIRMED",
        detail=f"Assigned to {locked_worker.name}.",
        tone="success",
        created_at=now,
    )
    add_notification(
        db,
        recipient_role="ADMIN",
        booking_id=booking.id,
        title=f"Booking confirmed · {booking.id}",
        subtitle=f"{locked_worker.name} accepted {booking.service_name} in {booking.locality}.",
        category="DISPATCH",
        severity="success",
    )
    db.flush()
    return booking, rnd, invitation


def decline_invitation(
    db: Session,
    invitation_id: str,
    worker: Worker,
    reason: str,
) -> tuple[Booking, DispatchRound, DispatchInvitation]:
    """Decline one worker's invitation. Requeues immediately only if last pending recipient."""
    inv_peek = db.execute(
        select(
            DispatchInvitation.id,
            DispatchInvitation.booking_id,
            DispatchInvitation.round_id,
            DispatchInvitation.worker_id,
        ).where(DispatchInvitation.id == invitation_id)
    ).first()
    if not inv_peek:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "OFFER_NOT_FOUND", "message": "This offer does not exist."},
        )
    if inv_peek.worker_id != worker.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "You do not have access to this invitation."},
        )

    booking = db.execute(select(Booking).where(Booking.id == inv_peek.booking_id).with_for_update()).scalar_one()
    rnd = db.execute(select(DispatchRound).where(DispatchRound.id == inv_peek.round_id).with_for_update()).scalar_one()
    invitation = db.execute(
        select(DispatchInvitation).where(DispatchInvitation.id == invitation_id).with_for_update()
    ).scalar_one()

    now = db_now(db)
    if rnd.status == "OPEN" and rnd.expires_at <= now:
        reconcile_expired_rounds(db, now_ts=now, booking_id=booking.id)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "EXPIRED", "message": "This offer window has already expired."},
        )

    if invitation.outcome != "PENDING" or rnd.status != "OPEN":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "OFFER_UNAVAILABLE", "message": "This offer is no longer open for response."},
        )

    clean_reason = (reason or "").strip() or "Declined by worker"
    invitation.outcome = "DECLINED"
    invitation.responded_at = now
    invitation.reason = clean_reason[:240]
    db.flush()

    remaining_pending = db.execute(
        select(func.count())
        .select_from(DispatchInvitation)
        .where(
            DispatchInvitation.round_id == rnd.id,
            DispatchInvitation.outcome == "PENDING",
        )
    ).scalar_one()

    add_event(
        db,
        booking.id,
        actor_type="WORKER",
        actor_name=worker.name,
        action=f"Declined round {rnd.round_number} offer",
        prior_state="OFFERED",
        new_state="REQUESTED" if remaining_pending == 0 else "OFFERED",
        detail=clean_reason,
        tone="warning",
        created_at=now,
    )

    if remaining_pending == 0:
        rnd.status = "ALL_DECLINED"
        rnd.closed_at = now
        if booking.status == "OFFERED":
            booking.status = "REQUESTED"
            booking.needs_reassignment = True
        add_notification(
            db,
            recipient_role="ADMIN",
            booking_id=booking.id,
            title=f"All workers declined · {booking.id}",
            subtitle=f"Round {rnd.round_number} closed — returned to unassigned queue.",
            category="DISPATCH",
            severity="error",
        )

    db.flush()
    return booking, rnd, invitation


def withdraw_round(
    db: Session,
    booking_id: str,
    admin_account: StaffAccount,
    reason: str = "Withdrawn by admin",
) -> DispatchRound:
    booking = db.execute(select(Booking).where(Booking.id == booking_id).with_for_update()).scalar_one_or_none()
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "BOOKING_NOT_FOUND", "message": "Booking not found."},
        )
    rnd = db.execute(
        select(DispatchRound)
        .where(DispatchRound.booking_id == booking.id, DispatchRound.status == "OPEN")
        .with_for_update()
    ).scalar_one_or_none()
    if not rnd:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "NO_OPEN_ROUND", "message": "No open dispatch round to withdraw."},
        )

    now = db_now(db)
    invs = db.execute(
        select(DispatchInvitation).where(DispatchInvitation.round_id == rnd.id).with_for_update()
    ).scalars().all()
    for inv in invs:
        if inv.outcome == "PENDING":
            inv.outcome = "WITHDRAWN"
            inv.responded_at = now
            inv.reason = reason[:240]

    rnd.status = "WITHDRAWN"
    rnd.closed_at = now
    if booking.status == "OFFERED":
        booking.status = "REQUESTED"
    add_event(
        db,
        booking.id,
        actor_type="ADMIN",
        actor_name=admin_account.name,
        action=f"Withdrew round {rnd.round_number}",
        prior_state="OFFERED",
        new_state="REQUESTED",
        detail=reason,
        tone="info",
        created_at=now,
    )
    db.flush()
    return rnd


def release_booking_reservation(db: Session, booking_id: str, reason: str, now_ts: datetime | None = None) -> int:
    now = now_ts or db_now(db)
    rows = db.execute(
        select(WorkerReservation)
        .where(WorkerReservation.booking_id == booking_id, WorkerReservation.active.is_(True))
        .with_for_update()
    ).scalars().all()
    for r in rows:
        r.active = False
        r.released_at = now
        r.release_reason = reason[:120]
    db.flush()
    return len(rows)


def close_open_round_for_cancel(db: Session, booking_id: str, reason: str, now_ts: datetime | None = None) -> None:
    now = now_ts or db_now(db)
    rnd = db.execute(
        select(DispatchRound)
        .where(DispatchRound.booking_id == booking_id, DispatchRound.status == "OPEN")
        .with_for_update()
    ).scalar_one_or_none()
    if not rnd:
        return
    invs = db.execute(
        select(DispatchInvitation).where(DispatchInvitation.round_id == rnd.id).with_for_update()
    ).scalars().all()
    for inv in invs:
        if inv.outcome == "PENDING":
            inv.outcome = "WITHDRAWN"
            inv.responded_at = now
            inv.reason = reason[:240]
    rnd.status = "CANCELLED"
    rnd.closed_at = now
    db.flush()


def reassign_booking(
    db: Session,
    booking_id: str,
    admin_account: StaffAccount,
    reason: str,
    auto_broadcast: bool = False,
    worker_ids: list[str] | None = None,
) -> Booking:
    booking_peek = db.execute(select(Booking.id, Booking.booking_date).where(Booking.id == booking_id)).first()
    if not booking_peek:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "BOOKING_NOT_FOUND", "message": "Booking not found."},
        )
    acquire_capacity_lock(db, booking_peek.booking_date)
    booking = db.execute(select(Booking).where(Booking.id == booking_id).with_for_update()).scalar_one()

    if booking.status not in ("CONFIRMED", "OFFERED"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "INVALID_STATE",
                "message": "Reassignment is only permitted before travel starts (CONFIRMED or OFFERED).",
            },
        )

    now = db_now(db)
    prior_state = booking.status
    clean_reason = (reason or "").strip() or "Reassigned by admin"
    prev_worker_id = booking.assigned_worker_id

    if booking.status == "OFFERED":
        withdraw_round(db, booking.id, admin_account, clean_reason)

    release_booking_reservation(db, booking.id, f"Reassigned: {clean_reason}", now_ts=now)
    booking.assigned_worker_id = None
    booking.status = "REQUESTED"
    booking.needs_reassignment = True

    add_event(
        db,
        booking.id,
        actor_type="ADMIN",
        actor_name=admin_account.name,
        action="Assignment revoked — reopened for dispatch",
        prior_state=prior_state,
        new_state="REQUESTED",
        detail=clean_reason,
        tone="warning",
        created_at=now,
    )
    if prev_worker_id:
        add_notification(
            db,
            recipient_role="WORKER",
            recipient_worker_id=prev_worker_id,
            booking_id=booking.id,
            title=f"Visit reassigned · {booking.id}",
            subtitle="Dispatch reopened this booking. Access has been removed.",
            category="DISPATCH",
            severity="info",
        )
    db.flush()

    if auto_broadcast:
        broadcast_round(db, booking.id, admin_account, worker_ids=worker_ids)
    return booking
