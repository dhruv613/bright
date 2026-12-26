"""Environment-driven settings for the Bright Car Wash API."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


def _load_local_pg_fallback() -> dict[str, str]:
    """Read gitignored backend/.pgdata/connection.env when DATABASE_URL is unset."""
    conn_file = Path(__file__).resolve().parent.parent / ".pgdata" / "connection.env"
    data: dict[str, str] = {}
    if conn_file.exists():
        for raw_line in conn_file.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            data[k.strip()] = v.strip()
    return data


_pg_fallback = _load_local_pg_fallback()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = os.environ.get("APP_ENV", "development")
    database_url: str = os.environ.get(
        "DATABASE_URL",
        _pg_fallback.get("DATABASE_URL", "postgresql+psycopg://postgres:postgres@127.0.0.1:54329/bright_dev"),
    )
    database_url_unpooled: str = os.environ.get(
        "DATABASE_URL_UNPOOLED",
        _pg_fallback.get("DATABASE_URL_UNPOOLED", _pg_fallback.get("DATABASE_URL", "")),
    )
    db_use_null_pool: bool = os.environ.get("DB_USE_NULL_POOL", "false").lower() == "true"

    # Vercel is HTTPS-only, so cookies default to Secure there.
    cookie_secure: bool = os.environ.get("COOKIE_SECURE", "true" if os.environ.get("VERCEL") else "false").lower() == "true"
    allowed_origins: str = os.environ.get(
        "ALLOWED_ORIGINS",
        "http://127.0.0.1:5173,http://localhost:5173,"
        "http://127.0.0.1:5174,http://localhost:5174,"
        "http://127.0.0.1:5175,http://localhost:5175,"
        "http://127.0.0.1:8000,http://localhost:8000",
    )
    session_ttl_hours: int = int(os.environ.get("SESSION_TTL_HOURS", "24"))
    track_session_ttl_days: int = int(os.environ.get("TRACK_SESSION_TTL_DAYS", "30"))
    serve_unified_dist: bool = os.environ.get("SERVE_UNIFIED_DIST", "false").lower() == "true"

    # Optional SMTP settings (Gmail App Password or any standard SMTP server) for Email OTP delivery.
    smtp_host: str = os.environ.get("SMTP_HOST", "smtp.gmail.com")
    smtp_port: int = int(os.environ.get("SMTP_PORT", "587"))
    smtp_user: str = os.environ.get("SMTP_USER", "")
    smtp_pass: str = os.environ.get("SMTP_PASS", "")
    smtp_from: str = os.environ.get("SMTP_FROM", "")
    smtp_use_tls: bool = os.environ.get("SMTP_USE_TLS", "true").lower() == "true"
    otp_ttl_minutes: int = int(os.environ.get("OTP_TTL_MINUTES", "10"))

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host.strip() and self.smtp_user.strip() and self.smtp_pass.strip())

    @property
    def effective_smtp_from(self) -> str:
        return (self.smtp_from or self.smtp_user).strip()

    @property
    def allowed_origins_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def normalized_runtime_db_url(self) -> str:
        url = self.database_url
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+psycopg://", 1)
        elif url.startswith("postgresql://") and "+psycopg" not in url:
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    @property
    def normalized_unpooled_db_url(self) -> str:
        raw = self.database_url_unpooled or self.database_url
        if raw.startswith("postgres://"):
            raw = raw.replace("postgres://", "postgresql+psycopg://", 1)
        elif raw.startswith("postgresql://") and "+psycopg" not in raw:
            raw = raw.replace("postgresql://", "postgresql+psycopg://", 1)
        return raw

    @property
    def should_use_null_pool(self) -> bool:
        return self.db_use_null_pool or "-pooler." in self.normalized_runtime_db_url or self.app_env == "production"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
