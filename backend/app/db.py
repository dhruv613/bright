"""SQLAlchemy 2 engine & session management (Neon NullPool compatible)."""
from __future__ import annotations

from collections.abc import Generator
import threading

from app.pg_driver import bootstrap_pg_driver

bootstrap_pg_driver()

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import get_settings


class Base(DeclarativeBase):
    pass


def build_engine(url: str | None = None, use_null_pool: bool | None = None):
    settings = get_settings()
    target_url = url or settings.normalized_runtime_db_url
    null_pool = settings.should_use_null_pool if use_null_pool is None else use_null_pool

    kwargs: dict = {
        "future": True,
        "pool_pre_ping": True,
    }
    if null_pool:
        kwargs["poolclass"] = NullPool
    else:
        kwargs["pool_size"] = 8
        kwargs["max_overflow"] = 12
        kwargs["pool_timeout"] = 30
    return create_engine(target_url, **kwargs)


engine = build_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)

_onboarding_schema_lock = threading.Lock()
_onboarding_schema_ready = False

_ONBOARDING_DDL = (
    "ALTER TABLE workers ADD COLUMN IF NOT EXISTS approval_status VARCHAR(24) NOT NULL DEFAULT 'APPROVED';",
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
    """,
    "CREATE INDEX IF NOT EXISTS ix_workers_approval_status ON workers (approval_status);",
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
    """,
    "CREATE INDEX IF NOT EXISTS ix_email_otps_account_id ON email_otps (account_id);",
    "CREATE INDEX IF NOT EXISTS ix_email_otps_email ON email_otps (email);",
    "CREATE INDEX IF NOT EXISTS ix_email_otps_expires_at ON email_otps (expires_at);",
    "ALTER TABLE staff_accounts ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL;",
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
    """,
    "CREATE INDEX IF NOT EXISTS ix_customer_accounts_phone_norm ON customer_accounts (phone_norm);",
    "CREATE INDEX IF NOT EXISTS ix_customer_accounts_email ON customer_accounts (email);",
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
    """,
    "CREATE INDEX IF NOT EXISTS ix_customer_sessions_customer_id ON customer_sessions (customer_id);",
    "CREATE INDEX IF NOT EXISTS ix_customer_sessions_token_hash ON customer_sessions (token_hash);",
    "ALTER TABLE bookings ADD COLUMN IF NOT EXISTS customer_account_id VARCHAR(64) NULL REFERENCES customer_accounts(id) ON DELETE SET NULL;",
    "CREATE INDEX IF NOT EXISTS ix_bookings_customer_account_id ON bookings (customer_account_id);",
)


def ensure_onboarding_schema() -> None:
    """Idempotently ensure additive worker approval & Email OTP schema exists."""
    global _onboarding_schema_ready
    if _onboarding_schema_ready:
        return
    with _onboarding_schema_lock:
        if _onboarding_schema_ready:
            return
        with engine.begin() as conn:
            for stmt in _ONBOARDING_DDL:
                conn.execute(text(stmt))
        _onboarding_schema_ready = True


def get_db() -> Generator[Session, None, None]:
    ensure_onboarding_schema()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def db_now(db: Session):
    """Fetch authoritative current UTC timestamp from PostgreSQL."""
    return db.execute(text("SELECT now()")).scalar_one()
