"""Pytest fixtures wired to real local PostgreSQL bright_test."""
from __future__ import annotations

import os
import secrets
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

# Point app config at bright_test BEFORE importing app modules.
TEST_DB_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://postgres@127.0.0.1:54329/bright_test",
)
os.environ["DATABASE_URL"] = TEST_DB_URL
os.environ["DATABASE_URL_UNPOOLED"] = TEST_DB_URL
os.environ["APP_ENV"] = "development"
os.environ["ALLOW_DEMO_SEED"] = "true"
os.environ["COOKIE_SECURE"] = "false"
# Throwaway passwords for the disposable test database; nothing is stored in Git.
os.environ.setdefault("SEED_ADMIN_PASSWORD", secrets.token_urlsafe(18))
os.environ.setdefault("SEED_WORKER_PASSWORD", secrets.token_urlsafe(18))

from app.pg_driver import bootstrap_pg_driver

bootstrap_pg_driver()

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

import main as app_main
from app.db import engine, ensure_onboarding_schema
from scripts.seed import seed_database


@pytest.fixture(autouse=True)
def reset_test_db():
    """Seed a clean deterministic state in bright_test before every test."""
    ensure_onboarding_schema()
    with Session(engine) as db:
        db.execute(
            text(
                "TRUNCATE TABLE customer_sessions, customer_accounts, email_otps, rate_limit_entries, idempotency_keys, staff_sessions RESTART IDENTITY CASCADE;"
            )
        )
        db.execute(text("DELETE FROM workers WHERE id NOT IN ('wrk_jay', 'wrk_kunal', 'wrk_ravi', 'wrk_chirag');"))
        db.execute(
            text(
                "DELETE FROM staff_accounts WHERE id NOT IN ('acc_admin', 'acc_wrk_jay', 'acc_wrk_kunal', 'acc_wrk_ravi', 'acc_wrk_chirag');"
            )
        )
        db.commit()
        seed_database(db, reset_operational=True)
    yield


@pytest.fixture()
def db_session():
    with Session(engine) as db:
        yield db


def make_client() -> TestClient:
    return TestClient(app_main.app, base_url="http://127.0.0.1:8000")


def login_client(client: TestClient, email: str, password: str) -> dict:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, f"Login failed for {email}: {resp.status_code} {resp.text}"
    data = resp.json()
    client.headers["X-CSRF-Token"] = data["csrfToken"]
    return data


def register_and_login_customer(
    client: TestClient,
    phone: str = "+91 98765 43210",
    email: str | None = "cust@example.com",
    password: str = "CustPass123!",
    name: str = "Test Customer",
) -> dict:
    resp = client.post(
        "/api/customer/auth/register",
        json={"name": name, "phone": phone, "email": email, "password": password},
    )
    if resp.status_code == 409:
        resp = client.post(
            "/api/customer/auth/login",
            json={"identifier": phone, "password": password},
        )
    assert resp.status_code in (200, 201), f"Customer auth failed: {resp.status_code} {resp.text}"
    data = resp.json()
    client.headers["X-CSRF-Token"] = data["csrfToken"]
    return data
