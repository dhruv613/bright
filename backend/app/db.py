"""SQLAlchemy 2 engine & session management (Neon NullPool compatible)."""
from __future__ import annotations

from collections.abc import Generator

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


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def db_now(db: Session):
    """Fetch authoritative current UTC timestamp from PostgreSQL."""
    return db.execute(text("SELECT now()")).scalar_one()
