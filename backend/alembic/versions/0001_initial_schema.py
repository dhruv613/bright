"""Initial BRIGHT Door Step Car Wash schema.

Revision ID: 0001_initial_schema
Revises: None
Create Date: 2026-12-23
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    has_btree_gist = bool(
        bind.execute(sa.text("SELECT 1 FROM pg_available_extensions WHERE name = 'btree_gist'")).fetchone()
    )
    if has_btree_gist:
        op.execute("CREATE EXTENSION IF NOT EXISTS btree_gist;")
    op.execute("CREATE SEQUENCE IF NOT EXISTS booking_ref_seq START 1057 INCREMENT 1;")

    op.create_table(
        "staff_accounts",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("email", sa.String(160), nullable=False),
        sa.Column("phone", sa.String(32), nullable=False, server_default=""),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("role", sa.String(16), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("avatar_initials", sa.String(4), nullable=False, server_default="BR"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("role IN ('ADMIN', 'WORKER')", name="ck_staff_accounts_role"),
        sa.UniqueConstraint("email", name="uq_staff_accounts_email"),
    )
    op.create_index("ix_staff_accounts_email", "staff_accounts", ["email"], unique=True)

    op.create_table(
        "staff_sessions",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("account_id", sa.String(64), sa.ForeignKey("staff_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(128), nullable=False),
        sa.Column("csrf_token", sa.String(128), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("token_hash", name="uq_staff_sessions_token_hash"),
    )
    op.create_index("ix_staff_sessions_account_id", "staff_sessions", ["account_id"])
    op.create_index("ix_staff_sessions_token_hash", "staff_sessions", ["token_hash"], unique=True)

    op.create_table(
        "rate_limit_entries",
        sa.Column("bucket_key", sa.String(200), primary_key=True),
        sa.Column("window_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_rate_limit_entries_expires_at", "rate_limit_entries", ["expires_at"])

    op.create_table(
        "idempotency_keys",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("scope", sa.String(80), nullable=False),
        sa.Column("actor_key", sa.String(120), nullable=False),
        sa.Column("idem_key", sa.String(160), nullable=False),
        sa.Column("request_hash", sa.String(64), nullable=False),
        sa.Column("status_code", sa.Integer(), nullable=False),
        sa.Column("response_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("scope", "actor_key", "idem_key", name="uq_idem_scope_actor_key"),
    )

    op.create_table(
        "company_settings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("company_name", sa.String(120), nullable=False, server_default="BRIGHT Door Step Car Wash"),
        sa.Column("city", sa.String(80), nullable=False, server_default="Mehsana"),
        sa.Column("state", sa.String(80), nullable=False, server_default="Gujarat"),
        sa.Column("phone", sa.String(40), nullable=False, server_default="+91 91574 90456"),
        sa.Column("whatsapp", sa.String(40), nullable=False, server_default="+91 91574 90456"),
        sa.Column("instagram", sa.String(80), nullable=False, server_default="@bright_car_07"),
        sa.Column("email", sa.String(160), nullable=False, server_default="operations@brightcarwash.demo"),
        sa.Column("currency", sa.String(8), nullable=False, server_default="INR"),
        sa.Column("timezone", sa.String(40), nullable=False, server_default="Asia/Kolkata"),
        sa.Column("operating_start_minutes", sa.Integer(), nullable=False, server_default="480"),
        sa.Column("operating_end_minutes", sa.Integer(), nullable=False, server_default="1080"),
        sa.Column("slot_increment_minutes", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("advance_notice_minutes", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("travel_buffer_minutes", sa.Integer(), nullable=False, server_default="20"),
        sa.Column("offer_expiry_minutes", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("max_advance_days", sa.Integer(), nullable=False, server_default="14"),
        sa.Column("dispatch_mode", sa.String(24), nullable=False, server_default="GROUP_BROADCAST"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )

    op.create_table(
        "service_areas",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("zone_label", sa.String(120), nullable=False),
        sa.Column("travel_buffer_minutes", sa.Integer(), nullable=False, server_default="20"),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.UniqueConstraint("name", name="uq_service_areas_name"),
    )

    op.create_table(
        "vehicle_categories",
        sa.Column("key", sa.String(32), primary_key=True),
        sa.Column("label", sa.String(64), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("sample_models", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
    )

    op.create_table(
        "wash_packages",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("inclusions", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("duration_minutes", sa.Integer(), nullable=False),
        sa.Column("price_hatchback_paise", sa.Integer(), nullable=False),
        sa.Column("price_sedan_paise", sa.Integer(), nullable=False),
        sa.Column("price_suv_muv_paise", sa.Integer(), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("badge", sa.String(64), nullable=True),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
    )

    op.create_table(
        "workers",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("account_id", sa.String(64), sa.ForeignKey("staff_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("phone", sa.String(40), nullable=False),
        sa.Column("role_label", sa.String(120), nullable=False, server_default="Doorstep Wash Specialist"),
        sa.Column("avatar_initials", sa.String(4), nullable=False),
        sa.Column("avatar_color", sa.String(16), nullable=False, server_default="#FFC107"),
        sa.Column("shift_start_minutes", sa.Integer(), nullable=False, server_default="480"),
        sa.Column("shift_end_minutes", sa.Integer(), nullable=False, server_default="1080"),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("joined_date", sa.Date(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("account_id", name="uq_workers_account_id"),
    )

    op.create_table(
        "worker_service_areas",
        sa.Column("worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("service_area_id", sa.String(64), sa.ForeignKey("service_areas.id", ondelete="CASCADE"), primary_key=True),
    )

    op.create_table(
        "worker_leaves",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("reason", sa.String(240), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("end_date >= start_date", name="ck_worker_leaves_date_range"),
    )
    op.create_index("ix_worker_leaves_worker_id", "worker_leaves", ["worker_id"])

    op.create_table(
        "bookings",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("booking_date", sa.Date(), nullable=False),
        sa.Column("slot_minutes", sa.Integer(), nullable=False),
        sa.Column("scheduled_start_utc", sa.DateTime(timezone=True), nullable=False),
        sa.Column("scheduled_end_utc", sa.DateTime(timezone=True), nullable=False),
        sa.Column("buffered_end_utc", sa.DateTime(timezone=True), nullable=False),
        sa.Column("customer_name", sa.String(120), nullable=False),
        sa.Column("customer_phone", sa.String(32), nullable=False),
        sa.Column("customer_phone_norm", sa.String(16), nullable=False),
        sa.Column("vehicle_model", sa.String(120), nullable=False),
        sa.Column("vehicle_category", sa.String(32), nullable=False),
        sa.Column("service_id", sa.String(64), nullable=False),
        sa.Column("service_name", sa.String(120), nullable=False),
        sa.Column("service_inclusions", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("duration_minutes", sa.Integer(), nullable=False),
        sa.Column("travel_buffer_minutes", sa.Integer(), nullable=False, server_default="20"),
        sa.Column("price_paise", sa.Integer(), nullable=False),
        sa.Column("service_area_id", sa.String(64), sa.ForeignKey("service_areas.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("locality", sa.String(120), nullable=False),
        sa.Column("address", sa.Text(), nullable=False),
        sa.Column("pin_code", sa.String(12), nullable=True),
        sa.Column("landmark", sa.String(160), nullable=True),
        sa.Column("lat", sa.Float(), nullable=True),
        sa.Column("lng", sa.Float(), nullable=True),
        sa.Column("access_notes", sa.Text(), nullable=True),
        sa.Column("has_parking_permission", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("has_water", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("has_power", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("access_uncertain", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("status", sa.String(24), nullable=False, server_default="REQUESTED"),
        sa.Column("assigned_worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("actual_worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("en_route_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("actual_start_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_date_ist", sa.Date(), nullable=True),
        sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancelled_date_ist", sa.Date(), nullable=True),
        sa.Column("cancel_reason", sa.Text(), nullable=True),
        sa.Column("cancelled_by", sa.String(32), nullable=True),
        sa.Column("service_notes", sa.Text(), nullable=True),
        sa.Column("source", sa.String(32), nullable=False, server_default="WEBSITE"),
        sa.Column("needs_reassignment", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("created_date_ist", sa.Date(), nullable=False),
        sa.CheckConstraint(
            "status IN ('REQUESTED','OFFERED','CONFIRMED','EN_ROUTE','IN_PROGRESS','COMPLETED','CANCELLED')",
            name="ck_bookings_status",
        ),
        sa.CheckConstraint("price_paise >= 0", name="ck_bookings_price_paise_nonneg"),
    )
    op.create_index("ix_bookings_booking_date", "bookings", ["booking_date"])
    op.create_index("ix_bookings_customer_phone_norm", "bookings", ["customer_phone_norm"])
    op.create_index("ix_bookings_service_area_id", "bookings", ["service_area_id"])
    op.create_index("ix_bookings_status", "bookings", ["status"])
    op.create_index("ix_bookings_assigned_worker_id", "bookings", ["assigned_worker_id"])
    op.create_index("ix_bookings_actual_worker_id", "bookings", ["actual_worker_id"])
    op.create_index("ix_bookings_completed_date_ist", "bookings", ["completed_date_ist"])
    op.create_index("ix_bookings_cancelled_date_ist", "bookings", ["cancelled_date_ist"])
    op.create_index("ix_bookings_created_date_ist", "bookings", ["created_date_ist"])
    op.create_index("ix_bookings_needs_reassignment", "bookings", ["needs_reassignment"])
    op.create_index("ix_bookings_date_status", "bookings", ["booking_date", "status"])

    op.create_table(
        "customer_tracking_grants",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_digest", sa.String(128), nullable=False),
        sa.Column("session_token_digest", sa.String(128), nullable=True),
        sa.Column("csrf_token", sa.String(128), nullable=False),
        sa.Column("session_expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("booking_id", name="uq_tracking_grants_booking_id"),
        sa.UniqueConstraint("token_digest", name="uq_tracking_grants_token_digest"),
        sa.UniqueConstraint("session_token_digest", name="uq_tracking_grants_session_digest"),
    )
    op.create_index("ix_customer_tracking_grants_token_digest", "customer_tracking_grants", ["token_digest"], unique=True)
    op.create_index("ix_customer_tracking_grants_session_token_digest", "customer_tracking_grants", ["session_token_digest"], unique=True)

    op.create_table(
        "reschedule_requests",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("requested_date", sa.Date(), nullable=False),
        sa.Column("requested_slot_minutes", sa.Integer(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.String(16), nullable=False, server_default="PENDING"),
        sa.Column("requested_by", sa.String(32), nullable=False, server_default="CUSTOMER"),
        sa.Column("resolved_by_account_id", sa.String(64), sa.ForeignKey("staff_accounts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("status IN ('PENDING','APPROVED','REJECTED')", name="ck_reschedule_status"),
    )
    op.create_index("ix_reschedule_requests_booking_id", "reschedule_requests", ["booking_id"])

    op.create_table(
        "dispatch_rounds",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="OPEN"),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("winning_invitation_id", sa.String(64), nullable=True),
        sa.Column("winning_worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_by_account_id", sa.String(64), sa.ForeignKey("staff_accounts.id", ondelete="SET NULL"), nullable=True),
        sa.CheckConstraint(
            "status IN ('OPEN','CLAIMED','EXPIRED','ALL_DECLINED','WITHDRAWN','CANCELLED')",
            name="ck_dispatch_rounds_status",
        ),
        sa.UniqueConstraint("booking_id", "round_number", name="uq_dispatch_rounds_booking_num"),
    )
    op.create_index("ix_dispatch_rounds_booking_id", "dispatch_rounds", ["booking_id"])
    op.create_index("ix_dispatch_rounds_status", "dispatch_rounds", ["status"])
    op.create_index("ix_dispatch_rounds_expires_at", "dispatch_rounds", ["expires_at"])
    op.create_index(
        "uq_dispatch_rounds_one_open",
        "dispatch_rounds",
        ["booking_id"],
        unique=True,
        postgresql_where=sa.text("status = 'OPEN'"),
    )

    op.create_table(
        "dispatch_invitations",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("round_id", sa.String(64), sa.ForeignKey("dispatch_rounds.id", ondelete="CASCADE"), nullable=False),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("outcome", sa.String(20), nullable=False, server_default="PENDING"),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.CheckConstraint(
            "outcome IN ('PENDING','ACCEPTED','DECLINED','TIMED_OUT','WITHDRAWN','TAKEN_BY_OTHER')",
            name="ck_dispatch_invitations_outcome",
        ),
        sa.UniqueConstraint("round_id", "worker_id", name="uq_invitation_round_worker"),
    )
    op.create_index("ix_dispatch_invitations_round_id", "dispatch_invitations", ["round_id"])
    op.create_index("ix_dispatch_invitations_booking_id", "dispatch_invitations", ["booking_id"])
    op.create_index("ix_dispatch_invitations_worker_id", "dispatch_invitations", ["worker_id"])
    op.create_index("ix_dispatch_invitations_outcome", "dispatch_invitations", ["outcome"])
    op.create_index("ix_dispatch_invitations_sent_at", "dispatch_invitations", ["sent_at"])

    op.create_table(
        "worker_reservations",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("reserved_range", postgresql.TSTZRANGE(), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("released_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("release_reason", sa.String(120), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_worker_reservations_booking_id", "worker_reservations", ["booking_id"])
    op.create_index("ix_worker_reservations_worker_id", "worker_reservations", ["worker_id"])
    op.create_index("ix_worker_reservations_active", "worker_reservations", ["active"])
    op.create_index(
        "uq_worker_reservations_one_active_booking",
        "worker_reservations",
        ["booking_id"],
        unique=True,
        postgresql_where=sa.text("active = true"),
    )
    # GiST index on reserved_range works on every PostgreSQL without btree_gist.
    op.execute(
        "CREATE INDEX ix_worker_reservations_range_gist "
        "ON worker_reservations USING gist (reserved_range) WHERE (active = true);"
    )
    # Native GiST exclusion constraint when btree_gist is installed (e.g., Neon / Linux PG).
    if has_btree_gist:
        op.execute(
            "ALTER TABLE worker_reservations ADD CONSTRAINT ex_worker_reservations_no_overlap "
            "EXCLUDE USING gist (worker_id WITH =, reserved_range WITH &&) WHERE (active = true);"
        )
    # Always install an atomic advisory-lock + range-overlap trigger raising SQLSTATE 23P01
    # so local pgserver (without btree_gist) enforces identical exclusion semantics.
    op.execute(
        """
        CREATE OR REPLACE FUNCTION fn_prevent_worker_reservation_overlap()
        RETURNS TRIGGER AS $$
        BEGIN
            IF NEW.active IS TRUE THEN
                PERFORM pg_advisory_xact_lock(hashtext('bright_wrk_' || NEW.worker_id));
                IF EXISTS (
                    SELECT 1
                    FROM worker_reservations r
                    WHERE r.active IS TRUE
                      AND r.worker_id = NEW.worker_id
                      AND r.id <> NEW.id
                      AND r.reserved_range && NEW.reserved_range
                ) THEN
                    RAISE EXCEPTION 'Worker reservation overlaps an existing active booking'
                        USING ERRCODE = '23P01',
                              CONSTRAINT = 'ex_worker_reservations_no_overlap';
                END IF;
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )
    op.execute(
        """
        CREATE TRIGGER trg_worker_reservations_no_overlap
        BEFORE INSERT OR UPDATE ON worker_reservations
        FOR EACH ROW EXECUTE FUNCTION fn_prevent_worker_reservation_overlap();
        """
    )

    op.create_table(
        "booking_checklist_items",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("item_key", sa.String(64), nullable=False),
        sa.Column("label", sa.String(200), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("completed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_by_worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="SET NULL"), nullable=True),
        sa.UniqueConstraint("booking_id", "item_key", name="uq_checklist_booking_item"),
    )
    op.create_index("ix_booking_checklist_items_booking_id", "booking_checklist_items", ["booking_id"])

    op.create_table(
        "booking_issues",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("issue_type", sa.String(32), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("resolved", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("resolved_by_account_id", sa.String(64), sa.ForeignKey("staff_accounts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint(
            "issue_type IN ('NO_ACCESS','CUSTOMER_ABSENT','WEATHER','MISSING_UTILITIES','OTHER')",
            name="ck_booking_issues_type",
        ),
    )
    op.create_index("ix_booking_issues_booking_id", "booking_issues", ["booking_id"])

    op.create_table(
        "payment_reports",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("method", sa.String(8), nullable=False),
        sa.Column("amount_paise", sa.Integer(), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="PENDING_REVIEW"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("method IN ('CASH','UPI')", name="ck_payment_reports_method"),
        sa.CheckConstraint("status IN ('PENDING_REVIEW','CONFIRMED','SUPERSEDED')", name="ck_payment_reports_status"),
    )
    op.create_index("ix_payment_reports_booking_id", "payment_reports", ["booking_id"])
    op.create_index("ix_payment_reports_worker_id", "payment_reports", ["worker_id"])
    op.create_index("ix_payment_reports_status", "payment_reports", ["status"])
    op.create_index(
        "uq_payment_reports_one_pending",
        "payment_reports",
        ["booking_id"],
        unique=True,
        postgresql_where=sa.text("status = 'PENDING_REVIEW'"),
    )

    op.create_table(
        "payment_receipts",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("amount_paise", sa.Integer(), nullable=False),
        sa.Column("method", sa.String(8), nullable=False),
        sa.Column("collector_worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("confirmed_by_account_id", sa.String(64), sa.ForeignKey("staff_accounts.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("collected_date_ist", sa.Date(), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.UniqueConstraint("booking_id", name="uq_payment_receipts_booking_id"),
        sa.CheckConstraint("method IN ('CASH','UPI')", name="ck_payment_receipts_method"),
        sa.CheckConstraint("amount_paise >= 0", name="ck_payment_receipts_amount_nonneg"),
    )
    op.create_index("ix_payment_receipts_collector_worker_id", "payment_receipts", ["collector_worker_id"])
    op.create_index("ix_payment_receipts_collected_date_ist", "payment_receipts", ["collected_date_ist"])

    op.create_table(
        "booking_events",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("actor_type", sa.String(24), nullable=False),
        sa.Column("actor_name", sa.String(120), nullable=False),
        sa.Column("action", sa.String(200), nullable=False),
        sa.Column("prior_state", sa.String(32), nullable=True),
        sa.Column("new_state", sa.String(32), nullable=True),
        sa.Column("detail", sa.Text(), nullable=True),
        sa.Column("tone", sa.String(16), nullable=False, server_default="neutral"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_booking_events_booking_id", "booking_events", ["booking_id"])

    op.create_table(
        "notifications",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("recipient_role", sa.String(16), nullable=False),
        sa.Column("recipient_worker_id", sa.String(64), sa.ForeignKey("workers.id", ondelete="CASCADE"), nullable=True),
        sa.Column("booking_id", sa.String(32), sa.ForeignKey("bookings.id", ondelete="CASCADE"), nullable=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("subtitle", sa.Text(), nullable=False, server_default=""),
        sa.Column("category", sa.String(24), nullable=False, server_default="DISPATCH"),
        sa.Column("severity", sa.String(16), nullable=False, server_default="info"),
        sa.Column("read", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_notifications_recipient_role", "notifications", ["recipient_role"])
    op.create_index("ix_notifications_recipient_worker_id", "notifications", ["recipient_worker_id"])


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS trg_worker_reservations_no_overlap ON worker_reservations;")
    op.execute("DROP FUNCTION IF EXISTS fn_prevent_worker_reservation_overlap();")
    for tbl in (
        "notifications",
        "booking_events",
        "payment_receipts",
        "payment_reports",
        "booking_issues",
        "booking_checklist_items",
        "worker_reservations",
        "dispatch_invitations",
        "dispatch_rounds",
        "reschedule_requests",
        "customer_tracking_grants",
        "bookings",
        "worker_leaves",
        "worker_service_areas",
        "workers",
        "wash_packages",
        "vehicle_categories",
        "service_areas",
        "company_settings",
        "idempotency_keys",
        "rate_limit_entries",
        "staff_sessions",
        "staff_accounts",
    ):
        op.drop_table(tbl)
    op.execute("DROP SEQUENCE IF EXISTS booking_ref_seq;")
