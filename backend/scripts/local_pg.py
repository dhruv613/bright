"""Manage local disposable PostgreSQL 16.2 instance for Windows dev & tests.

Uses the PostgreSQL 16.2 binaries bundled by ``pgserver`` on a deterministic
local port (default 54329) via ``pg_ctl.exe``, avoiding random ports and log
sharing violations. Also bootstraps pure-Python ``psycopg`` (``PSYCOPG_IMPL=python``)
with bundled ``libpq.dll`` so Windows Application Control policies are respected.
"""
from __future__ import annotations

import argparse
import os
import signal
import subprocess
import sys
import time
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.pg_driver import bootstrap_pg_driver

bootstrap_pg_driver()

import pgserver
import psycopg

DEFAULT_DATA_DIR = BACKEND_ROOT / ".pgdata"
DEFAULT_PORT = int(os.environ.get("BRIGHT_PG_PORT", "54329"))


def _pg_bin_dir() -> Path:
    return Path(pgserver.__file__).resolve().parent / "pginstall" / "bin"


def _pg_ctl_path() -> Path:
    exe = "pg_ctl.exe" if sys.platform == "win32" else "pg_ctl"
    return _pg_bin_dir() / exe


def _initdb_path() -> Path:
    exe = "initdb.exe" if sys.platform == "win32" else "initdb"
    return _pg_bin_dir() / exe


def _is_running(data_dir: Path) -> bool:
    if not (data_dir / "PG_VERSION").exists():
        return False
    res = subprocess.run(
        [str(_pg_ctl_path()), "-D", str(data_dir), "status"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    return res.returncode == 0


def _ensure_initialized(data_dir: Path) -> None:
    if (data_dir / "PG_VERSION").exists():
        return
    data_dir.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            str(_initdb_path()),
            "-D",
            str(data_dir),
            "-U",
            "postgres",
            "-A",
            "trust",
            "--encoding=UTF8",
            "--locale=C",
        ],
        check=True,
    )


def start_server(data_dir: Path, port: int) -> None:
    _ensure_initialized(data_dir)
    if _is_running(data_dir):
        print(f"PostgreSQL already running in {data_dir}")
        return

    log_dir = data_dir.parent / ".pglogs"
    log_dir.mkdir(parents=True, exist_ok=True)
    log_file = log_dir / "postgres.log"
    # Clean stale postmaster.pid only when pg_ctl status confirmed not running.
    pid_file = data_dir / "postmaster.pid"
    if pid_file.exists():
        pid_file.unlink(missing_ok=True)

    # Start detached so Windows handles don't block the parent Python process.
    creationflags = 0
    if sys.platform == "win32":
        creationflags = subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP

    # Redirect stdio to DEVNULL so child postgres.exe cannot hold parent pipe handles open.
    subprocess.run(
        [
            str(_pg_ctl_path()),
            "-D",
            str(data_dir),
            "-l",
            str(log_file),
            "-w",
            "-t",
            "60",
            "-o",
            f"-h 127.0.0.1 -p {port}",
            "start",
        ],
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=True,
        creationflags=creationflags,
    )
    print(f"Started PostgreSQL 16.2 on 127.0.0.1:{port}")


def stop_server(data_dir: Path) -> None:
    if not _is_running(data_dir):
        print("PostgreSQL is not running.")
        return
    subprocess.run(
        [str(_pg_ctl_path()), "-D", str(data_dir), "-m", "fast", "-w", "stop"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        check=True,
    )
    print("PostgreSQL stopped cleanly.")


def ensure_databases(port: int, data_dir: Path) -> dict[str, str]:
    base_uri = f"postgresql://postgres@127.0.0.1:{port}/postgres"
    with psycopg.connect(base_uri, autocommit=True) as conn:
        for db_name in ("bright_dev", "bright_test"):
            exists = conn.execute(
                "SELECT 1 FROM pg_database WHERE datname = %s", (db_name,)
            ).fetchone()
            if not exists:
                conn.execute(f'CREATE DATABASE "{db_name}"')
                print(f"Created database: {db_name}")
            else:
                print(f"Database ready: {db_name}")

    result_urls: dict[str, str] = {}
    for db_name in ("bright_dev", "bright_test"):
        uri = f"postgresql://postgres@127.0.0.1:{port}/{db_name}"
        with psycopg.connect(uri, autocommit=True) as conn:
            has_btree_gist = conn.execute(
                "SELECT 1 FROM pg_available_extensions WHERE name = 'btree_gist'"
            ).fetchone()
            if has_btree_gist:
                conn.execute("CREATE EXTENSION IF NOT EXISTS btree_gist;")
                ext = conn.execute(
                    "SELECT extname, extversion FROM pg_extension WHERE extname = 'btree_gist'"
                ).fetchone()
                ext_status = f"btree_gist={ext[1] if ext else 'MISSING'}"
            else:
                ext_status = "btree_gist=UNAVAILABLE (using DB advisory-lock overlap trigger)"
            ver = conn.execute("SELECT version()").fetchone()[0]
            print(f"{db_name}: {ext_status} | {ver.split(',')[0]}")
        result_urls[db_name] = f"postgresql+psycopg://postgres@127.0.0.1:{port}/{db_name}"

    info_path = data_dir / "connection.env"
    info_path.write_text(
        f"DATABASE_URL={result_urls['bright_dev']}\n"
        f"DATABASE_URL_UNPOOLED={result_urls['bright_dev']}\n"
        f"TEST_DATABASE_URL={result_urls['bright_test']}\n",
        encoding="utf-8",
    )
    print(f"Saved local DB URIs to {info_path}")
    return result_urls


def main() -> int:
    parser = argparse.ArgumentParser(description="Local disposable PostgreSQL helper")
    parser.add_argument("--ensure", action="store_true", help="Start PostgreSQL and ensure databases exist")
    parser.add_argument("--serve", action="store_true", help="Start and keep alive until Ctrl+C")
    parser.add_argument("--stop", action="store_true", help="Stop local PostgreSQL cleanly")
    parser.add_argument("--status", action="store_true", help="Print PostgreSQL status")
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR)
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    args = parser.parse_args()

    if args.status:
        running = _is_running(args.data_dir)
        print("running" if running else "stopped")
        return 0 if running else 1

    if args.stop:
        stop_server(args.data_dir)
        return 0

    start_server(args.data_dir, args.port)
    ensure_databases(args.port, args.data_dir)

    if args.serve:
        print(f"PostgreSQL listening on 127.0.0.1:{args.port}. Press Ctrl+C to stop.")
        stop = False

        def _handle(_sig, _frame):
            nonlocal stop
            stop = True

        signal.signal(signal.SIGINT, _handle)
        signal.signal(signal.SIGTERM, _handle)
        try:
            while not stop:
                time.sleep(1.0)
        finally:
            stop_server(args.data_dir)
        return 0

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
