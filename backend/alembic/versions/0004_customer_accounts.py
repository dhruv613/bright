"""Add customer_accounts, customer_sessions, and bookings.customer_account_id.

Revision ID: 0004_customer_accounts
Revises: 0003_staff_profile_avatar
Create Date: 2026-12-26
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op

revision: str = "0004_customer_accounts"
down_revision: Union[str, None] = "0003_staff_profile_avatar"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS customer_accounts (
            id VARCHAR(64) PRIMARY KEY,
            name VARCHAR(120) NOT NULL,
            phone VARCHAR(32) NOT NULL,
            phone_norm VARCHAR(16) NOT NULL UNIQUE,
            email VARCHAR(160) NULL UNIQUE,
            password_hash TEXT NOT NULL,
            active BOOLEAN NOT NULL DEFAULT true,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_customer_accounts_phone_norm ON customer_accounts (phone_norm);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_customer_accounts_email ON customer_accounts (email);")

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS customer_sessions (
            id VARCHAR(64) PRIMARY KEY,
            customer_id VARCHAR(64) NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
            token_hash VARCHAR(128) NOT NULL UNIQUE,
            csrf_token VARCHAR(128) NOT NULL,
            expires_at TIMESTAMPTZ NOT NULL,
            revoked_at TIMESTAMPTZ NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_customer_sessions_customer_id ON customer_sessions (customer_id);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_customer_sessions_token_hash ON customer_sessions (token_hash);")

    op.execute(
        """
        ALTER TABLE bookings
        ADD COLUMN IF NOT EXISTS customer_account_id VARCHAR(64) NULL
        REFERENCES customer_accounts(id) ON DELETE SET NULL;
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_bookings_customer_account_id ON bookings (customer_account_id);")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_bookings_customer_account_id;")
    op.execute("ALTER TABLE bookings DROP COLUMN IF EXISTS customer_account_id;")
    op.execute("DROP INDEX IF EXISTS ix_customer_sessions_token_hash;")
    op.execute("DROP INDEX IF EXISTS ix_customer_sessions_customer_id;")
    op.execute("DROP TABLE IF EXISTS customer_sessions;")
    op.execute("DROP INDEX IF EXISTS ix_customer_accounts_email;")
    op.execute("DROP INDEX IF EXISTS ix_customer_accounts_phone_norm;")
    op.execute("DROP TABLE IF EXISTS customer_accounts;")
