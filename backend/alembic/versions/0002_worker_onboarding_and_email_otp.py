"""Add worker approval_status and email_otps table for onboarding and Email OTP reset.

Revision ID: 0002_worker_onboarding_otp
Revises: 0001_initial_schema
Create Date: 2026-12-26
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op

revision: str = "0002_worker_onboarding_otp"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE workers ADD COLUMN IF NOT EXISTS approval_status VARCHAR(24) NOT NULL DEFAULT 'APPROVED';"
    )
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'ck_workers_approval_status'
            ) THEN
                ALTER TABLE workers
                ADD CONSTRAINT ck_workers_approval_status
                CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED'));
            END IF;
        END $$;
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_workers_approval_status ON workers (approval_status);")

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS email_otps (
            id VARCHAR(64) PRIMARY KEY,
            account_id VARCHAR(64) NOT NULL REFERENCES staff_accounts(id) ON DELETE CASCADE,
            email VARCHAR(160) NOT NULL,
            purpose VARCHAR(32) NOT NULL DEFAULT 'PASSWORD_RESET',
            code_hash VARCHAR(128) NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0,
            expires_at TIMESTAMPTZ NOT NULL,
            consumed_at TIMESTAMPTZ NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            CONSTRAINT ck_email_otps_purpose CHECK (purpose IN ('PASSWORD_RESET'))
        );
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_email_otps_account_id ON email_otps (account_id);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_email_otps_email ON email_otps (email);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_email_otps_expires_at ON email_otps (expires_at);")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_email_otps_expires_at;")
    op.execute("DROP INDEX IF EXISTS ix_email_otps_email;")
    op.execute("DROP INDEX IF EXISTS ix_email_otps_account_id;")
    op.execute("DROP TABLE IF EXISTS email_otps;")

    op.execute("DROP INDEX IF EXISTS ix_workers_approval_status;")
    op.execute("ALTER TABLE workers DROP CONSTRAINT IF EXISTS ck_workers_approval_status;")
    op.execute("ALTER TABLE workers DROP COLUMN IF EXISTS approval_status;")
