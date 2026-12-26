"""Add nullable avatar_url column to staff_accounts for Admin & Worker profile photos.

Revision ID: 0003_staff_profile_avatar
Revises: 0002_worker_onboarding_otp
Create Date: 2026-12-26
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op

revision: str = "0003_staff_profile_avatar"
down_revision: Union[str, None] = "0002_worker_onboarding_otp"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE staff_accounts ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL;")


def downgrade() -> None:
    op.execute("ALTER TABLE staff_accounts DROP COLUMN IF EXISTS avatar_url;")
