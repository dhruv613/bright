"""Role-scoped JSON serializers for Public, Customer, Worker, and Admin API views.

Privacy invariants enforced here:
- Customer tracking responses expose ONLY worker first name and Bright support contact.
- Worker pre-acceptance offer responses NEVER contain customer name, phone, address,
  coordinates, vehicle model, notes, or other workers' identities.
- Worker post-completion/revoked job responses redact customer contact details.
"""
from __future__ import annotations

from datetime import datetime

from app.models import (
    Booking,
    BookingIssue,
    CompanySettings,
    DispatchInvitation,
    DispatchRound,
    Notification,
    RescheduleRequest,
    ServiceArea,
    VehicleCategory,
    WashPackage,
    Worker,
)
from app.time_utils import format_slot_time, to_ist_date


def _first_name(full_name: str | None) -> str | None:
    if not full_name:
        return None
    parts = full_name.strip().split()
    return parts[0] if parts else None


def serialize_settings(s: CompanySettings) -> dict:
    return {
        "companyName": s.company_name,
        "city": s.city,
        "state": s.state,
        "phone": s.phone,
        "whatsapp": s.whatsapp,
        "instagram": s.instagram,
        "email": s.email,
        "currency": s.currency,
        "timezone": s.timezone,
        "operatingStartMinutes": s.operating_start_minutes,
        "operatingEndMinutes": s.operating_end_minutes,
        "slotIncrementMinutes": s.slot_increment_minutes,
        "advanceNoticeMinutes": s.advance_notice_minutes,
        "travelBufferMinutes": s.travel_buffer_minutes,
        "offerExpiryMinutes": s.offer_expiry_minutes,
        "maxAdvanceDays": s.max_advance_days,
        "dispatchMode": s.dispatch_mode,
        "singleWorkerOfferMode": s.dispatch_mode == "SINGLE_TARGET",
    }


def serialize_service_area(a: ServiceArea) -> dict:
    return {
        "id": a.id,
        "name": a.name,
        "zoneLabel": a.zone_label,
        "travelBufferMinutes": a.travel_buffer_minutes,
        "active": a.active,
        "notes": a.notes or "",
    }


def serialize_vehicle_category(c: VehicleCategory) -> dict:
    return {
        "key": c.key,
        "label": c.label,
        "description": c.description,
        "sampleModels": list(c.sample_models or []),
        "active": c.active,
    }


def _inclusion_labels(inclusions: list) -> list[str]:
    out = []
    for item in inclusions or []:
        if isinstance(item, dict):
            out.append(str(item.get("label", "")))
        else:
            out.append(str(item))
    return out


def _inclusion_objects(inclusions: list) -> list[dict]:
    out = []
    for idx, item in enumerate(inclusions or []):
        if isinstance(item, dict):
            out.append({"id": str(item.get("id", f"item_{idx}")), "label": str(item.get("label", ""))})
        else:
            slug = "".join(ch.lower() if ch.isalnum() else "_" for ch in str(item)).strip("_")[:48]
            out.append({"id": slug or f"item_{idx}", "label": str(item)})
    return out


def serialize_wash_package(p: WashPackage) -> dict:
    return {
        "id": p.id,
        "name": p.name,
        "description": p.description,
        "inclusions": _inclusion_labels(p.inclusions),
        "inclusionItems": _inclusion_objects(p.inclusions),
        "durationMinutes": p.duration_minutes,
        "prices": {
            "hatchback": p.price_hatchback_paise // 100,
            "sedan": p.price_sedan_paise // 100,
            "suv_muv": p.price_suv_muv_paise // 100,
        },
        "pricesPaise": {
            "hatchback": p.price_hatchback_paise,
            "sedan": p.price_sedan_paise,
            "suv_muv": p.price_suv_muv_paise,
        },
        "active": p.active,
        "badge": p.badge,
        "sortOrder": p.sort_order,
    }


def serialize_worker_admin(w: Worker, area_id_to_name: dict[str, str] | None = None) -> dict:
    area_ids = [lnk.service_area_id for lnk in w.area_links]
    area_names = (
        [area_id_to_name.get(aid, aid) for aid in area_ids]
        if area_id_to_name is not None
        else area_ids
    )
    return {
        "id": w.id,
        "name": w.name,
        "email": w.account.email if w.account else "",
        "phone": w.phone,
        "avatarInitials": w.avatar_initials,
        "avatarColor": w.avatar_color,
        "avatarUrl": w.account.avatar_url if w.account else None,
        "shiftStartMinutes": w.shift_start_minutes,
        "shiftEndMinutes": w.shift_end_minutes,
        "active": w.active,
        "approvalStatus": w.approval_status,
        "serviceAreaIds": area_ids,
        "serviceAreas": area_names,
        "leaves": [
            {
                "id": lv.id,
                "startDate": lv.start_date.isoformat(),
                "endDate": lv.end_date.isoformat(),
                "reason": lv.reason,
            }
            for lv in sorted(w.leaves, key=lambda x: x.start_date)
        ],
        "joinedDate": w.joined_date.isoformat(),
        "roleLabel": w.role_label,
    }


def serialize_worker_profile(
    w: Worker,
    email: str,
    area_map: dict[str, str],
    server_now: datetime,
    avatar_url: str | None = None,
) -> dict:
    effective_avatar = avatar_url if avatar_url is not None else (w.account.avatar_url if w.account else None)
    return {
        "id": w.id,
        "name": w.name,
        "email": email,
        "phone": w.phone,
        "roleLabel": w.role_label,
        "avatarInitials": w.avatar_initials,
        "avatarColor": w.avatar_color,
        "avatarUrl": effective_avatar,
        "shiftStartMinutes": w.shift_start_minutes,
        "shiftEndMinutes": w.shift_end_minutes,
        "shiftLabel": f"{format_slot_time(w.shift_start_minutes)} – {format_slot_time(w.shift_end_minutes)}",
        "active": w.active,
        "serviceAreas": [
            {"id": lnk.service_area_id, "name": area_map.get(lnk.service_area_id, lnk.service_area_id)}
            for lnk in w.area_links
        ],
        "leaves": [
            {
                "id": lv.id,
                "startDate": lv.start_date.isoformat(),
                "endDate": lv.end_date.isoformat(),
                "reason": lv.reason,
            }
            for lv in sorted(w.leaves, key=lambda x: x.start_date)
        ],
        "joinedDate": w.joined_date.isoformat(),
        "serverNow": server_now.isoformat(),
        "todayIst": to_ist_date(server_now).isoformat(),
    }


def _payment_summary(b: Booking) -> dict:
    receipt = b.receipt
    pending_report = next((r for r in b.payment_reports if r.status == "PENDING_REVIEW"), None)
    if receipt:
        return {
            "paymentStatus": "PAID",
            "paymentMethod": receipt.method,
            "paidAtIso": receipt.confirmed_at.isoformat(),
            "paidDateIst": receipt.collected_date_ist.isoformat(),
            "collectorWorkerId": receipt.collector_worker_id,
            "paymentReportedByWorkerId": pending_report.worker_id if pending_report else None,
            "paymentNote": receipt.note,
        }
    if pending_report:
        return {
            "paymentStatus": "PENDING_REVIEW",
            "paymentMethod": pending_report.method,
            "paidAtIso": None,
            "paidDateIst": None,
            "collectorWorkerId": None,
            "paymentReportedByWorkerId": pending_report.worker_id,
            "paymentNote": pending_report.note,
        }
    return {
        "paymentStatus": "UNPAID",
        "paymentMethod": None,
        "paidAtIso": None,
        "paidDateIst": None,
        "collectorWorkerId": None,
        "paymentReportedByWorkerId": None,
        "paymentNote": None,
    }


def serialize_booking_admin(b: Booking, worker_names: dict[str, str], server_now: datetime) -> dict:
    open_round = next((r for r in b.rounds if r.status == "OPEN"), None)
    active_round = None
    if open_round:
        invs = sorted(open_round.invitations, key=lambda i: worker_names.get(i.worker_id, i.worker_id))
        recipients = [
            {
                "invitationId": inv.id,
                "workerId": inv.worker_id,
                "workerName": worker_names.get(inv.worker_id, inv.worker_id),
                "outcome": inv.outcome,
                "respondedAtIso": inv.responded_at.isoformat() if inv.responded_at else None,
                "reason": inv.reason,
            }
            for inv in invs
        ]
        active_round = {
            "id": open_round.id,
            "roundNumber": open_round.round_number,
            "status": open_round.status,
            "sentAtIso": open_round.sent_at.isoformat(),
            "expiresAtIso": open_round.expires_at.isoformat(),
            "recipientCount": len(recipients),
            "pendingCount": sum(1 for r in recipients if r["outcome"] == "PENDING"),
            "declinedCount": sum(1 for r in recipients if r["outcome"] == "DECLINED"),
            "recipients": recipients,
        }

    # Back-compat shape for legacy UI slots if needed (uses first pending recipient if any)
    first_pending = next((r for r in (active_round["recipients"] if active_round else []) if r["outcome"] == "PENDING"), None)
    active_offer = (
        {
            "id": first_pending["invitationId"],
            "workerId": first_pending["workerId"],
            "sentAtIso": active_round["sentAtIso"],
            "expiresAtIso": active_round["expiresAtIso"],
        }
        if active_round and first_pending
        else None
    )

    unresolved_issue = next((iss for iss in b.issues if not iss.resolved), None)
    latest_issue = unresolved_issue or (sorted(b.issues, key=lambda i: i.created_at, reverse=True)[0] if b.issues else None)
    pay = _payment_summary(b)

    return {
        "id": b.id,
        "bookingDate": b.booking_date.isoformat(),
        "slotMinutes": b.slot_minutes,
        "scheduledStartUtc": b.scheduled_start_utc.isoformat(),
        "scheduledEndUtc": b.scheduled_end_utc.isoformat(),
        "customerName": b.customer_name,
        "customerPhone": b.customer_phone,
        "vehicleModel": b.vehicle_model,
        "vehicleCategory": b.vehicle_category,
        "serviceId": b.service_id,
        "serviceName": b.service_name,
        "serviceInclusions": _inclusion_labels(b.service_inclusions),
        "durationMinutes": b.duration_minutes,
        "travelBufferMinutes": b.travel_buffer_minutes,
        "amountInr": b.price_paise // 100,
        "pricePaise": b.price_paise,
        "serviceAreaId": b.service_area_id,
        "address": b.address,
        "pinCode": b.pin_code,
        "locality": b.locality,
        "landmark": b.landmark,
        "coordinates": {"lat": b.lat, "lng": b.lng} if b.lat is not None and b.lng is not None else None,
        "accessNotes": b.access_notes,
        "serviceNotes": b.service_notes,
        "hasParkingPermission": b.has_parking_permission,
        "hasWater": b.has_water,
        "hasPower": b.has_power,
        "accessUncertain": b.access_uncertain,
        "status": b.status,
        "needsReassignment": b.needs_reassignment,
        "assignedWorkerId": b.assigned_worker_id,
        "actualWorkerId": b.actual_worker_id,
        "activeRound": active_round,
        "activeOffer": active_offer,
        "attempts": [
            {
                "id": inv.id,
                "roundId": inv.round_id,
                "workerId": inv.worker_id,
                "workerName": worker_names.get(inv.worker_id, inv.worker_id),
                "sentAtIso": inv.sent_at.isoformat(),
                "expiresAtIso": inv.expires_at.isoformat(),
                "respondedAtIso": inv.responded_at.isoformat() if inv.responded_at else None,
                "outcome": inv.outcome,
                "reason": inv.reason,
            }
            for inv in sorted(b.invitations, key=lambda x: x.sent_at, reverse=True)
        ],
        "events": [
            {
                "id": ev.id,
                "timestampIso": ev.created_at.isoformat(),
                "actor": ev.actor_name,
                "actorType": ev.actor_type,
                "action": ev.action,
                "detail": ev.detail,
                "tone": ev.tone,
            }
            for ev in sorted(b.events, key=lambda x: x.created_at, reverse=True)
        ],
        "checklistItems": [
            {
                "id": item.id,
                "itemKey": item.item_key,
                "label": item.label,
                "completed": item.completed,
                "completedAtIso": item.completed_at.isoformat() if item.completed_at else None,
            }
            for item in sorted(b.checklist_items, key=lambda x: x.sort_order)
        ],
        "issueReport": (
            {
                "id": latest_issue.id,
                "type": latest_issue.issue_type,
                "note": latest_issue.note,
                "reportedAtIso": latest_issue.created_at.isoformat(),
                "reportedByWorkerId": latest_issue.worker_id,
                "resolved": latest_issue.resolved,
            }
            if latest_issue
            else None
        ),
        "paymentReports": [
            {
                "id": pr.id,
                "workerId": pr.worker_id,
                "workerName": worker_names.get(pr.worker_id, pr.worker_id),
                "method": pr.method,
                "amountPaise": pr.amount_paise,
                "amountInr": pr.amount_paise // 100,
                "note": pr.note,
                "status": pr.status,
                "createdAtIso": pr.created_at.isoformat(),
            }
            for pr in b.payment_reports
        ],
        "rescheduleRequests": [
            {
                "id": rr.id,
                "requestedDate": rr.requested_date.isoformat(),
                "requestedSlotMinutes": rr.requested_slot_minutes,
                "reason": rr.reason,
                "status": rr.status,
                "requestedBy": rr.requested_by,
                "createdAtIso": rr.created_at.isoformat(),
            }
            for rr in b.reschedule_requests
        ],
        **pay,
        "createdAtIso": b.created_at.isoformat(),
        "createdDateIst": b.created_date_ist.isoformat(),
        "enRouteAtIso": b.en_route_at.isoformat() if b.en_route_at else None,
        "actualStartIso": b.actual_start_at.isoformat() if b.actual_start_at else None,
        "completedAtIso": b.completed_at.isoformat() if b.completed_at else None,
        "completedDateIst": b.completed_date_ist.isoformat() if b.completed_date_ist else None,
        "cancelledAtIso": b.cancelled_at.isoformat() if b.cancelled_at else None,
        "cancelledDateIst": b.cancelled_date_ist.isoformat() if b.cancelled_date_ist else None,
        "cancelReason": b.cancel_reason,
        "source": b.source,
        "serverNow": server_now.isoformat(),
    }


def serialize_worker_offer(inv: DispatchInvitation, b: Booking, server_now: datetime) -> dict:
    """STRICTLY REDACTED pre-acceptance offer payload.

    MUST NOT contain: customerName, customerPhone, address, pinCode, landmark,
    coordinates, vehicleModel, accessNotes, serviceNotes, or other workers.
    """
    return {
        "invitationId": inv.id,
        "roundId": inv.round_id,
        "serviceName": b.service_name,
        "vehicleCategory": b.vehicle_category,
        "locality": b.locality,
        "bookingDate": b.booking_date.isoformat(),
        "slotMinutes": b.slot_minutes,
        "timeLabel": f"{format_slot_time(b.slot_minutes)} – {format_slot_time(b.slot_minutes + b.duration_minutes)}",
        "durationMinutes": b.duration_minutes,
        "hasParkingPermission": b.has_parking_permission,
        "hasWater": b.has_water,
        "hasPower": b.has_power,
        "accessUncertain": b.access_uncertain,
        "sharedOfferNotice": "Offered to other eligible workers too",
        "sentAtIso": inv.sent_at.isoformat(),
        "expiresAtIso": inv.expires_at.isoformat(),
        "serverNow": server_now.isoformat(),
    }


def serialize_worker_job_summary(b: Booking, server_now: datetime) -> dict:
    """Safe summary used in schedule/history lists and post-completion screens."""
    pay = _payment_summary(b)
    return {
        "id": b.id,
        "bookingDate": b.booking_date.isoformat(),
        "slotMinutes": b.slot_minutes,
        "timeLabel": f"{format_slot_time(b.slot_minutes)} – {format_slot_time(b.slot_minutes + b.duration_minutes)}",
        "serviceName": b.service_name,
        "vehicleCategory": b.vehicle_category,
        "locality": b.locality,
        "durationMinutes": b.duration_minutes,
        "pricePaise": b.price_paise,
        "amountInr": b.price_paise // 100,
        "status": b.status,
        "paymentStatus": pay["paymentStatus"],
        "paymentMethod": pay["paymentMethod"],
        "hasOpenIssue": any(not iss.resolved for iss in b.issues),
        "completedAtIso": b.completed_at.isoformat() if b.completed_at else None,
        "actualStartIso": b.actual_start_at.isoformat() if b.actual_start_at else None,
        "serverNow": server_now.isoformat(),
    }


def serialize_worker_active_visit(b: Booking, server_now: datetime) -> dict:
    """Full visit payload — ONLY for the currently assigned worker while CONFIRMED/EN_ROUTE/IN_PROGRESS."""
    pay = _payment_summary(b)
    return {
        "id": b.id,
        "redacted": False,
        "bookingDate": b.booking_date.isoformat(),
        "slotMinutes": b.slot_minutes,
        "timeLabel": f"{format_slot_time(b.slot_minutes)} – {format_slot_time(b.slot_minutes + b.duration_minutes)}",
        "serviceName": b.service_name,
        "durationMinutes": b.duration_minutes,
        "pricePaise": b.price_paise,
        "amountInr": b.price_paise // 100,
        "status": b.status,
        "customerName": b.customer_name,
        "customerPhone": b.customer_phone,
        "vehicleModel": b.vehicle_model,
        "vehicleCategory": b.vehicle_category,
        "locality": b.locality,
        "address": b.address,
        "pinCode": b.pin_code,
        "landmark": b.landmark,
        "coordinates": {"lat": b.lat, "lng": b.lng} if b.lat is not None and b.lng is not None else None,
        "accessNotes": b.access_notes,
        "serviceNotes": b.service_notes,
        "hasParkingPermission": b.has_parking_permission,
        "hasWater": b.has_water,
        "hasPower": b.has_power,
        "accessUncertain": b.access_uncertain,
        "enRouteAtIso": b.en_route_at.isoformat() if b.en_route_at else None,
        "actualStartIso": b.actual_start_at.isoformat() if b.actual_start_at else None,
        "checklist": [
            {
                "id": item.id,
                "itemKey": item.item_key,
                "label": item.label,
                "completed": item.completed,
                "completedAtIso": item.completed_at.isoformat() if item.completed_at else None,
            }
            for item in sorted(b.checklist_items, key=lambda x: x.sort_order)
        ],
        "issues": [
            {
                "id": iss.id,
                "type": iss.issue_type,
                "note": iss.note,
                "resolved": iss.resolved,
                "createdAtIso": iss.created_at.isoformat(),
                "updatedAtIso": iss.updated_at.isoformat(),
            }
            for iss in sorted(b.issues, key=lambda x: x.created_at, reverse=True)
        ],
        "paymentStatus": pay["paymentStatus"],
        "paymentMethod": pay["paymentMethod"],
        "serverNow": server_now.isoformat(),
    }


def serialize_customer_tracking(
    b: Booking,
    assigned_worker_name: str | None,
    settings: CompanySettings,
    server_now: datetime,
) -> dict:
    """Customer-safe tracking view: hides staff rejections, offers, internal notes, worker phone."""
    # Map internal states to customer-friendly label
    label_map = {
        "REQUESTED": "Request received",
        "OFFERED": "Request received",
        "CONFIRMED": "Confirmed",
        "EN_ROUTE": "Worker on the way",
        "IN_PROGRESS": "Wash in progress",
        "COMPLETED": "Wash complete",
        "CANCELLED": "Cancelled",
    }
    pay = _payment_summary(b)
    pending_reschedule = next((rr for rr in b.reschedule_requests if rr.status == "PENDING"), None)

    # Customer-safe timeline milestones only (never expose offers/declines/withdrawals/internal notes)
    timeline = [
        {"stage": "REQUESTED", "label": "Request received", "done": True, "atIso": b.created_at.isoformat()}
    ]
    if b.status == "CANCELLED":
        timeline.append(
            {
                "stage": "CANCELLED",
                "label": "Cancelled",
                "done": True,
                "atIso": b.cancelled_at.isoformat() if b.cancelled_at else None,
            }
        )
    else:
        is_confirmed = b.status in ("CONFIRMED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED")
        conf_ev = next((e for e in b.events if e.new_state == "CONFIRMED"), None)
        timeline.append(
            {
                "stage": "CONFIRMED",
                "label": "Confirmed",
                "done": is_confirmed,
                "atIso": conf_ev.created_at.isoformat() if conf_ev and is_confirmed else None,
            }
        )
        timeline.append(
            {
                "stage": "EN_ROUTE",
                "label": "Worker on the way",
                "done": b.status in ("EN_ROUTE", "IN_PROGRESS", "COMPLETED"),
                "atIso": b.en_route_at.isoformat() if b.en_route_at else None,
            }
        )
        timeline.append(
            {
                "stage": "IN_PROGRESS",
                "label": "Wash in progress",
                "done": b.status in ("IN_PROGRESS", "COMPLETED"),
                "atIso": b.actual_start_at.isoformat() if b.actual_start_at else None,
            }
        )
        timeline.append(
            {
                "stage": "COMPLETED",
                "label": "Wash complete",
                "done": b.status == "COMPLETED",
                "atIso": b.completed_at.isoformat() if b.completed_at else None,
            }
        )

    customer_payment_label = (
        f"Paid ({pay['paymentMethod']})" if pay["paymentStatus"] == "PAID" else "Payment pending (pay after wash)"
    )

    return {
        "reference": b.id,
        "status": "REQUESTED" if b.status == "OFFERED" else b.status,
        "statusLabel": label_map.get(b.status, b.status),
        "bookingDate": b.booking_date.isoformat(),
        "slotMinutes": b.slot_minutes,
        "timeLabel": f"{format_slot_time(b.slot_minutes)} – {format_slot_time(b.slot_minutes + b.duration_minutes)}",
        "serviceName": b.service_name,
        "serviceInclusions": _inclusion_labels(b.service_inclusions),
        "durationMinutes": b.duration_minutes,
        "vehicleCategory": b.vehicle_category,
        "vehicleModel": b.vehicle_model,
        "locality": b.locality,
        "address": b.address,
        "pricePaise": b.price_paise,
        "amountInr": b.price_paise // 100,
        "workerFirstName": _first_name(assigned_worker_name) if b.status in ("CONFIRMED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED") else None,
        "paymentStatus": "PAID" if pay["paymentStatus"] == "PAID" else "UNPAID",
        "paymentLabel": customer_payment_label,
        "canCancel": b.status in ("REQUESTED", "OFFERED", "CONFIRMED"),
        "canReschedule": b.status in ("REQUESTED", "OFFERED", "CONFIRMED"),
        "pendingReschedule": (
            {
                "id": pending_reschedule.id,
                "requestedDate": pending_reschedule.requested_date.isoformat(),
                "requestedSlotMinutes": pending_reschedule.requested_slot_minutes,
                "timeLabel": format_slot_time(pending_reschedule.requested_slot_minutes),
                "reason": pending_reschedule.reason,
                "createdAtIso": pending_reschedule.created_at.isoformat(),
            }
            if pending_reschedule
            else None
        ),
        "timeline": timeline,
        "support": {
            "companyName": settings.company_name,
            "phone": settings.phone,
            "whatsapp": settings.whatsapp,
            "city": f"{settings.city}, {settings.state}",
        },
        "serverNow": server_now.isoformat(),
    }


def serialize_notification(n: Notification) -> dict:
    return {
        "id": n.id,
        "title": n.title,
        "subtitle": n.subtitle,
        "category": n.category,
        "severity": n.severity,
        "read": n.read,
        "bookingId": n.booking_id,
        "timestampIso": n.created_at.isoformat(),
    }
