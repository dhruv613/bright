"""SQLAlchemy 2 models for BRIGHT Door Step Car Wash."""
from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Sequence,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, TSTZRANGE
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

booking_ref_seq = Sequence("booking_ref_seq", start=1057, increment=1)


class StaffAccount(Base):
    __tablename__ = "staff_accounts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    email: Mapped[str] = mapped_column(String(160), unique=True, nullable=False, index=True)
    phone: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)  # ADMIN | WORKER
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    avatar_initials: Mapped[str] = mapped_column(String(4), nullable=False, default="BR")
    avatar_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))

    worker: Mapped[Worker | None] = relationship("Worker", back_populates="account", uselist=False)

    __table_args__ = (CheckConstraint("role IN ('ADMIN', 'WORKER')", name="ck_staff_accounts_role"),)


class StaffSession(Base):
    __tablename__ = "staff_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    account_id: Mapped[str] = mapped_column(String(64), ForeignKey("staff_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    csrf_token: Mapped[str] = mapped_column(String(128), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))


class EmailOtp(Base):
    __tablename__ = "email_otps"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    account_id: Mapped[str] = mapped_column(String(64), ForeignKey("staff_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    purpose: Mapped[str] = mapped_column(String(32), nullable=False, default="PASSWORD_RESET")
    code_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))

    __table_args__ = (CheckConstraint("purpose IN ('PASSWORD_RESET')", name="ck_email_otps_purpose"),)


class RateLimitEntry(Base):
    __tablename__ = "rate_limit_entries"

    bucket_key: Mapped[str] = mapped_column(String(200), primary_key=True)
    window_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)


class IdempotencyKey(Base):
    __tablename__ = "idempotency_keys"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    scope: Mapped[str] = mapped_column(String(80), nullable=False)
    actor_key: Mapped[str] = mapped_column(String(120), nullable=False)
    idem_key: Mapped[str] = mapped_column(String(160), nullable=False)
    request_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    status_code: Mapped[int] = mapped_column(Integer, nullable=False)
    response_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))

    __table_args__ = (UniqueConstraint("scope", "actor_key", "idem_key", name="uq_idem_scope_actor_key"),)


class CustomerAccount(Base):
    __tablename__ = "customer_accounts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), nullable=False)
    phone_norm: Mapped[str] = mapped_column(String(16), unique=True, nullable=False, index=True)
    email: Mapped[str | None] = mapped_column(String(160), unique=True, nullable=True, index=True)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))


class CustomerSession(Base):
    __tablename__ = "customer_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    customer_id: Mapped[str] = mapped_column(String(64), ForeignKey("customer_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    csrf_token: Mapped[str] = mapped_column(String(128), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))


class CompanySettings(Base):
    __tablename__ = "company_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    company_name: Mapped[str] = mapped_column(String(120), nullable=False, default="BRIGHT Door Step Car Wash")
    city: Mapped[str] = mapped_column(String(80), nullable=False, default="Mehsana")
    state: Mapped[str] = mapped_column(String(80), nullable=False, default="Gujarat")
    phone: Mapped[str] = mapped_column(String(40), nullable=False, default="+91 99247 27716")
    whatsapp: Mapped[str] = mapped_column(String(40), nullable=False, default="+91 99247 27716")
    instagram: Mapped[str] = mapped_column(String(80), nullable=False, default="@bright_car_07")
    email: Mapped[str] = mapped_column(String(160), nullable=False, default="meet5011@gmail.com")
    currency: Mapped[str] = mapped_column(String(8), nullable=False, default="INR")
    timezone: Mapped[str] = mapped_column(String(40), nullable=False, default="Asia/Kolkata")
    operating_start_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=480)
    operating_end_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=1080)
    slot_increment_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    advance_notice_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    travel_buffer_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    offer_expiry_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    max_advance_days: Mapped[int] = mapped_column(Integer, nullable=False, default=14)
    dispatch_mode: Mapped[str] = mapped_column(String(24), nullable=False, default="GROUP_BROADCAST")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))


class ServiceArea(Base):
    __tablename__ = "service_areas"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    zone_label: Mapped[str] = mapped_column(String(120), nullable=False)
    travel_buffer_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class VehicleCategory(Base):
    __tablename__ = "vehicle_categories"

    key: Mapped[str] = mapped_column(String(32), primary_key=True)
    label: Mapped[str] = mapped_column(String(64), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sample_models: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class WashPackage(Base):
    __tablename__ = "wash_packages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    inclusions: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)  # [{id, label}]
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    price_hatchback_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    price_sedan_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    price_suv_muv_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    badge: Mapped[str | None] = mapped_column(String(64), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    def price_for_category(self, category: str) -> int:
        if category == "hatchback":
            return self.price_hatchback_paise
        if category == "sedan":
            return self.price_sedan_paise
        if category == "suv_muv":
            return self.price_suv_muv_paise
        raise ValueError(f"Unsupported vehicle category: {category}")


class Worker(Base):
    __tablename__ = "workers"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    account_id: Mapped[str] = mapped_column(String(64), ForeignKey("staff_accounts.id", ondelete="RESTRICT"), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(40), nullable=False)
    role_label: Mapped[str] = mapped_column(String(120), nullable=False, default="Doorstep Wash Specialist")
    avatar_initials: Mapped[str] = mapped_column(String(4), nullable=False)
    avatar_color: Mapped[str] = mapped_column(String(16), nullable=False, default="#FFC107")
    shift_start_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=480)
    shift_end_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=1080)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    approval_status: Mapped[str] = mapped_column(String(24), nullable=False, default="APPROVED", index=True)
    joined_date: Mapped[date] = mapped_column(Date, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))

    account: Mapped[StaffAccount] = relationship("StaffAccount", back_populates="worker")
    area_links: Mapped[list[WorkerServiceArea]] = relationship(
        "WorkerServiceArea", back_populates="worker", cascade="all, delete-orphan"
    )
    leaves: Mapped[list[WorkerLeave]] = relationship(
        "WorkerLeave", back_populates="worker", cascade="all, delete-orphan"
    )

    __table_args__ = (
        CheckConstraint("approval_status IN ('PENDING', 'APPROVED', 'REJECTED')", name="ck_workers_approval_status"),
    )


class WorkerServiceArea(Base):
    __tablename__ = "worker_service_areas"

    worker_id: Mapped[str] = mapped_column(String(64), ForeignKey("workers.id", ondelete="CASCADE"), primary_key=True)
    service_area_id: Mapped[str] = mapped_column(String(64), ForeignKey("service_areas.id", ondelete="CASCADE"), primary_key=True)

    worker: Mapped[Worker] = relationship("Worker", back_populates="area_links")
    service_area: Mapped[ServiceArea] = relationship("ServiceArea")


class WorkerLeave(Base):
    __tablename__ = "worker_leaves"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    worker_id: Mapped[str] = mapped_column(String(64), ForeignKey("workers.id", ondelete="CASCADE"), nullable=False, index=True)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    reason: Mapped[str] = mapped_column(String(240), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))

    worker: Mapped[Worker] = relationship("Worker", back_populates="leaves")

    __table_args__ = (CheckConstraint("end_date >= start_date", name="ck_worker_leaves_date_range"),)


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    booking_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    slot_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    scheduled_start_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    scheduled_end_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    buffered_end_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    customer_account_id: Mapped[str | None] = mapped_column(
        String(64), ForeignKey("customer_accounts.id", ondelete="SET NULL"), nullable=True, index=True
    )
    customer_name: Mapped[str] = mapped_column(String(120), nullable=False)
    customer_phone: Mapped[str] = mapped_column(String(32), nullable=False)
    customer_phone_norm: Mapped[str] = mapped_column(String(16), nullable=False, index=True)

    vehicle_model: Mapped[str] = mapped_column(String(120), nullable=False)
    vehicle_category: Mapped[str] = mapped_column(String(32), nullable=False)

    service_id: Mapped[str] = mapped_column(String(64), nullable=False)
    service_name: Mapped[str] = mapped_column(String(120), nullable=False)
    service_inclusions: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    travel_buffer_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    price_paise: Mapped[int] = mapped_column(Integer, nullable=False)

    service_area_id: Mapped[str] = mapped_column(String(64), ForeignKey("service_areas.id", ondelete="RESTRICT"), nullable=False, index=True)
    locality: Mapped[str] = mapped_column(String(120), nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    pin_code: Mapped[str | None] = mapped_column(String(12), nullable=True)
    landmark: Mapped[str | None] = mapped_column(String(160), nullable=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    access_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    has_parking_permission: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    has_water: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    has_power: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    access_uncertain: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    status: Mapped[str] = mapped_column(String(24), nullable=False, default="REQUESTED", index=True)
    assigned_worker_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("workers.id", ondelete="SET NULL"), nullable=True, index=True)
    actual_worker_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("workers.id", ondelete="SET NULL"), nullable=True, index=True)

    en_route_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    actual_start_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_date_ist: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_date_ist: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    cancel_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    cancelled_by: Mapped[str | None] = mapped_column(String(32), nullable=True)

    service_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="WEBSITE")
    needs_reassignment: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))
    created_date_ist: Mapped[date] = mapped_column(Date, nullable=False, index=True)

    service_area: Mapped[ServiceArea] = relationship("ServiceArea")
    checklist_items: Mapped[list[BookingChecklistItem]] = relationship(
        "BookingChecklistItem", back_populates="booking", cascade="all, delete-orphan", order_by="BookingChecklistItem.sort_order"
    )
    issues: Mapped[list[BookingIssue]] = relationship("BookingIssue", back_populates="booking", cascade="all, delete-orphan")
    rounds: Mapped[list[DispatchRound]] = relationship(
        "DispatchRound", back_populates="booking", cascade="all, delete-orphan", order_by="DispatchRound.round_number"
    )
    invitations: Mapped[list[DispatchInvitation]] = relationship(
        "DispatchInvitation", back_populates="booking", cascade="all, delete-orphan", order_by="DispatchInvitation.sent_at"
    )
    events: Mapped[list[BookingEvent]] = relationship(
        "BookingEvent", back_populates="booking", cascade="all, delete-orphan", order_by="BookingEvent.created_at"
    )
    payment_reports: Mapped[list[PaymentReport]] = relationship(
        "PaymentReport", back_populates="booking", cascade="all, delete-orphan", order_by="PaymentReport.created_at.desc()"
    )
    receipt: Mapped[PaymentReceipt | None] = relationship("PaymentReceipt", back_populates="booking", uselist=False)
    reschedule_requests: Mapped[list[RescheduleRequest]] = relationship(
        "RescheduleRequest", back_populates="booking", cascade="all, delete-orphan", order_by="RescheduleRequest.created_at.desc()"
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('REQUESTED','OFFERED','CONFIRMED','EN_ROUTE','IN_PROGRESS','COMPLETED','CANCELLED')",
            name="ck_bookings_status",
        ),
        CheckConstraint("price_paise >= 0", name="ck_bookings_price_paise_nonneg"),
        Index("ix_bookings_date_status", "booking_date", "status"),
    )


class CustomerTrackingGrant(Base):
    __tablename__ = "customer_tracking_grants"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), unique=True, nullable=False)
    token_digest: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    session_token_digest: Mapped[str | None] = mapped_column(String(128), unique=True, nullable=True, index=True)
    csrf_token: Mapped[str] = mapped_column(String(128), nullable=False)
    session_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))


class RescheduleRequest(Base):
    __tablename__ = "reschedule_requests"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    requested_date: Mapped[date] = mapped_column(Date, nullable=False)
    requested_slot_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="PENDING")  # PENDING | APPROVED | REJECTED
    requested_by: Mapped[str] = mapped_column(String(32), nullable=False, default="CUSTOMER")
    resolved_by_account_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("staff_accounts.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    booking: Mapped[Booking] = relationship("Booking", back_populates="reschedule_requests")

    __table_args__ = (CheckConstraint("status IN ('PENDING','APPROVED','REJECTED')", name="ck_reschedule_status"),)


class DispatchRound(Base):
    __tablename__ = "dispatch_rounds"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="OPEN", index=True)
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    winning_invitation_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    winning_worker_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("workers.id", ondelete="SET NULL"), nullable=True)
    created_by_account_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("staff_accounts.id", ondelete="SET NULL"), nullable=True)

    booking: Mapped[Booking] = relationship("Booking", back_populates="rounds")
    invitations: Mapped[list[DispatchInvitation]] = relationship(
        "DispatchInvitation", back_populates="round", cascade="all, delete-orphan"
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('OPEN','CLAIMED','EXPIRED','ALL_DECLINED','WITHDRAWN','CANCELLED')",
            name="ck_dispatch_rounds_status",
        ),
        UniqueConstraint("booking_id", "round_number", name="uq_dispatch_rounds_booking_num"),
        Index(
            "uq_dispatch_rounds_one_open",
            "booking_id",
            unique=True,
            postgresql_where=text("status = 'OPEN'"),
        ),
    )


class DispatchInvitation(Base):
    __tablename__ = "dispatch_invitations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    round_id: Mapped[str] = mapped_column(String(64), ForeignKey("dispatch_rounds.id", ondelete="CASCADE"), nullable=False, index=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    worker_id: Mapped[str] = mapped_column(String(64), ForeignKey("workers.id", ondelete="RESTRICT"), nullable=False, index=True)
    outcome: Mapped[str] = mapped_column(String(20), nullable=False, default="PENDING", index=True)
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    round: Mapped[DispatchRound] = relationship("DispatchRound", back_populates="invitations")
    booking: Mapped[Booking] = relationship("Booking", back_populates="invitations")
    worker: Mapped[Worker] = relationship("Worker")

    __table_args__ = (
        CheckConstraint(
            "outcome IN ('PENDING','ACCEPTED','DECLINED','TIMED_OUT','WITHDRAWN','TAKEN_BY_OTHER')",
            name="ck_dispatch_invitations_outcome",
        ),
        UniqueConstraint("round_id", "worker_id", name="uq_invitation_round_worker"),
    )


class WorkerReservation(Base):
    __tablename__ = "worker_reservations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    worker_id: Mapped[str] = mapped_column(String(64), ForeignKey("workers.id", ondelete="RESTRICT"), nullable=False, index=True)
    reserved_range: Mapped[object] = mapped_column(TSTZRANGE, nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    release_reason: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))

    __table_args__ = (
        Index(
            "uq_worker_reservations_one_active_booking",
            "booking_id",
            unique=True,
            postgresql_where=text("active = true"),
        ),
        Index(
            "ix_worker_reservations_range_gist",
            "reserved_range",
            postgresql_using="gist",
            postgresql_where=text("active = true"),
        ),
        # Overlap exclusion is enforced in 0001_initial_schema.py via BOTH:
        # 1. Atomic advisory-lock + range-overlap trigger raising SQLSTATE 23P01 (works on all PG incl. pgserver)
        # 2. Native GiST EXCLUDE constraint `ex_worker_reservations_no_overlap` whenever `btree_gist` is available (e.g., Neon).
    )


class BookingChecklistItem(Base):
    __tablename__ = "booking_checklist_items"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    item_key: Mapped[str] = mapped_column(String(64), nullable=False)
    label: Mapped[str] = mapped_column(String(200), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_by_worker_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("workers.id", ondelete="SET NULL"), nullable=True)

    booking: Mapped[Booking] = relationship("Booking", back_populates="checklist_items")

    __table_args__ = (UniqueConstraint("booking_id", "item_key", name="uq_checklist_booking_item"),)


class BookingIssue(Base):
    __tablename__ = "booking_issues"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    worker_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("workers.id", ondelete="SET NULL"), nullable=True)
    issue_type: Mapped[str] = mapped_column(String(32), nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False)
    resolved: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resolved_by_account_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("staff_accounts.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))

    booking: Mapped[Booking] = relationship("Booking", back_populates="issues")

    __table_args__ = (
        CheckConstraint(
            "issue_type IN ('NO_ACCESS','CUSTOMER_ABSENT','WEATHER','MISSING_UTILITIES','OTHER')",
            name="ck_booking_issues_type",
        ),
    )


class PaymentReport(Base):
    __tablename__ = "payment_reports"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    worker_id: Mapped[str] = mapped_column(String(64), ForeignKey("workers.id", ondelete="RESTRICT"), nullable=False, index=True)
    method: Mapped[str] = mapped_column(String(8), nullable=False)
    amount_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="PENDING_REVIEW", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))

    booking: Mapped[Booking] = relationship("Booking", back_populates="payment_reports")

    __table_args__ = (
        CheckConstraint("method IN ('CASH','UPI')", name="ck_payment_reports_method"),
        CheckConstraint("status IN ('PENDING_REVIEW','CONFIRMED','SUPERSEDED')", name="ck_payment_reports_status"),
        Index(
            "uq_payment_reports_one_pending",
            "booking_id",
            unique=True,
            postgresql_where=text("status = 'PENDING_REVIEW'"),
        ),
    )


class PaymentReceipt(Base):
    __tablename__ = "payment_receipts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="RESTRICT"), unique=True, nullable=False)
    amount_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    method: Mapped[str] = mapped_column(String(8), nullable=False)
    collector_worker_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("workers.id", ondelete="SET NULL"), nullable=True, index=True)
    confirmed_by_account_id: Mapped[str] = mapped_column(String(64), ForeignKey("staff_accounts.id", ondelete="RESTRICT"), nullable=False)
    confirmed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    collected_date_ist: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)

    booking: Mapped[Booking] = relationship("Booking", back_populates="receipt")

    __table_args__ = (
        CheckConstraint("method IN ('CASH','UPI')", name="ck_payment_receipts_method"),
        CheckConstraint("amount_paise >= 0", name="ck_payment_receipts_amount_nonneg"),
    )


class BookingEvent(Base):
    __tablename__ = "booking_events"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    actor_type: Mapped[str] = mapped_column(String(24), nullable=False)  # CUSTOMER | WORKER | ADMIN | SYSTEM
    actor_name: Mapped[str] = mapped_column(String(120), nullable=False)
    action: Mapped[str] = mapped_column(String(200), nullable=False)
    prior_state: Mapped[str | None] = mapped_column(String(32), nullable=True)
    new_state: Mapped[str | None] = mapped_column(String(32), nullable=True)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    tone: Mapped[str] = mapped_column(String(16), nullable=False, default="neutral")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))

    booking: Mapped[Booking] = relationship("Booking", back_populates="events")


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    recipient_role: Mapped[str] = mapped_column(String(16), nullable=False, index=True)  # ADMIN | WORKER
    recipient_worker_id: Mapped[str | None] = mapped_column(String(64), ForeignKey("workers.id", ondelete="CASCADE"), nullable=True, index=True)
    booking_id: Mapped[str | None] = mapped_column(String(32), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    subtitle: Mapped[str] = mapped_column(Text, nullable=False, default="")
    category: Mapped[str] = mapped_column(String(24), nullable=False, default="DISPATCH")
    severity: Mapped[str] = mapped_column(String(16), nullable=False, default="info")
    read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=text("now()"))
