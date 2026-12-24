"""Load the schema and demo data into a Neon database from this computer.

Reads backups/neon.env (gitignored):
    DATABASE_URL_UNPOOLED=<Neon direct connection string>
    SEED_ADMIN_PASSWORD=...
    SEED_WORKER_PASSWORD=...

The Windows libpq used locally is built without SSL, and Neon only accepts SSL.
So this script opens a port on 127.0.0.1 and forwards it to Neon over verified TLS
while Alembic and the seed run. Nothing secret is printed.

Because the local side has no SSL, libpq cannot do SCRAM channel binding and refuses a
server that offers it, so the forwarder removes that one offer. The connection to Neon
stays encrypted and the server certificate is still verified.

Run from the project folder:  backend\\.venv\\Scripts\\python.exe scripts\\neon_setup.py
"""
from __future__ import annotations

import os
import socket
import ssl
import struct
import subprocess
import sys
import threading
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / "backups" / "neon.env"
SSL_REQUEST = struct.pack("!II", 8, 80877103)


COUNT_ACCOUNTS = """
from app.db import engine
from sqlalchemy import text
with engine.connect() as c:
    print(c.execute(text("SELECT count(*) FROM staff_accounts")).scalar_one())
"""


def read_env_file() -> dict[str, str]:
    path = ENV_FILE if ENV_FILE.exists() else ENV_FILE.with_name("neon.env.txt")
    if not path.exists():
        sys.exit(f"Missing {ENV_FILE}")
    values: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.strip().strip("'\"")
        if value.startswith("psql "):  # Neon can copy a whole psql command
            value = value[5:].strip().strip("'\"")
        values[key.strip()] = value
    return values


def pipe(source: socket.socket, target: socket.socket) -> None:
    try:
        while data := source.recv(65536):
            target.sendall(data)
    except OSError:
        pass
    finally:
        for sock in (source, target):
            try:
                sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass


def read_exact(sock: socket.socket, size: int) -> bytes:
    data = b""
    while len(data) < size:
        chunk = sock.recv(size - len(data))
        if not chunk:
            raise OSError("connection closed during sign-in")
        data += chunk
    return data


def relay_from_server(remote: socket.socket, client: socket.socket) -> None:
    """Forward server replies, dropping the channel-binding offer from the first one."""
    try:
        header = read_exact(remote, 5)
        body = read_exact(remote, struct.unpack("!I", header[1:])[0] - 4)
        if header[:1] == b"R" and body[:4] == struct.pack("!I", 10):
            offered = [m for m in body[4:].split(b"\0") if m and m != b"SCRAM-SHA-256-PLUS"]
            body = body[:4] + b"".join(m + b"\0" for m in offered) + b"\0"
        client.sendall(header[:1] + struct.pack("!I", len(body) + 4) + body)
    except OSError:
        pass
    pipe(remote, client)


def serve(listener: socket.socket, host: str, port: int, context: ssl.SSLContext) -> None:
    while True:
        try:
            client, _ = listener.accept()
        except OSError:
            return
        try:
            raw = socket.create_connection((host, port), timeout=30)
            raw.sendall(SSL_REQUEST)
            if raw.recv(1) != b"S":
                raise OSError("server refused SSL")
            remote = context.wrap_socket(raw, server_hostname=host)
            remote.settimeout(None)
        except (OSError, ssl.SSLError) as error:
            print(f"Could not open a secure connection: {error}", file=sys.stderr)
            client.close()
            continue
        threading.Thread(target=pipe, args=(client, remote), daemon=True).start()
        threading.Thread(target=relay_from_server, args=(remote, client), daemon=True).start()


def run(label: str, args: list[str], env: dict[str, str]) -> None:
    print(f"== {label}")
    result = subprocess.run([sys.executable, *args], cwd=ROOT / "backend", env=env)
    if result.returncode != 0:
        sys.exit(f"{label} failed with exit code {result.returncode}")


def main() -> None:
    values = read_env_file()
    missing = [k for k in ("DATABASE_URL_UNPOOLED", "SEED_ADMIN_PASSWORD", "SEED_WORKER_PASSWORD") if not values.get(k)]
    if missing:
        sys.exit("neon.env is missing: " + ", ".join(missing))
    short = [k for k in ("SEED_ADMIN_PASSWORD", "SEED_WORKER_PASSWORD") if len(values[k]) < 12]
    if short:
        sys.exit("Use at least 12 characters for: " + ", ".join(short))

    url = urlsplit(values["DATABASE_URL_UNPOOLED"])
    database = url.path.lstrip("/")
    if not url.scheme.startswith("postgres") or not url.hostname or not url.username:
        sys.exit("DATABASE_URL_UNPOOLED is not a PostgreSQL connection string")
    if "-pooler." in url.hostname:
        sys.exit("Use the direct string (Connection pooling OFF) in neon.env")

    listener = socket.create_server(("127.0.0.1", 0))
    context = ssl.create_default_context(cafile=os.environ.get("NEON_SETUP_CAFILE"))
    threading.Thread(target=serve, args=(listener, url.hostname, url.port or 5432, context), daemon=True).start()

    userinfo = url.netloc.rsplit("@", 1)[0]
    local = urlunsplit(
        ("postgresql+psycopg", f"{userinfo}@127.0.0.1:{listener.getsockname()[1]}", url.path, "sslmode=disable", "")
    )
    env = {
        **os.environ,
        "DATABASE_URL": local,
        "DATABASE_URL_UNPOOLED": local,
        "APP_ENV": "development",
        "ALLOW_DEMO_SEED": "true",
        "SEED_ADMIN_PASSWORD": values["SEED_ADMIN_PASSWORD"],
        "SEED_WORKER_PASSWORD": values["SEED_WORKER_PASSWORD"],
    }
    env.pop("PGSSLMODE", None)

    print(f"Target database '{database}' on {url.hostname}")
    run("Creating tables", ["-m", "alembic", "upgrade", "head"], env)
    # Seeding replaces bookings, so never repeat it on a database that already has accounts.
    accounts = subprocess.run(
        [sys.executable, "-c", COUNT_ACCOUNTS], cwd=ROOT / "backend", env=env, capture_output=True, text=True
    )
    if accounts.returncode != 0:
        sys.exit("Could not read the database after creating tables")
    if int(accounts.stdout.strip()) and "--reset" not in sys.argv:
        print("Accounts already exist, so demo data was left as it is. Add --reset to replace it.")
    else:
        run("Loading demo data", ["scripts/seed.py"], env)
    listener.close()
    print("Done.")


if __name__ == "__main__":
    main()
