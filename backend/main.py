"""FastAPI entrypoint for BRIGHT Door Step Car Wash."""
from __future__ import annotations

import mimetypes
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.pg_driver import bootstrap_pg_driver

bootstrap_pg_driver()

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.routers import admin as admin_router
from app.routers import auth as auth_router
from app.routers import customer_auth as customer_auth_router
from app.routers import public as public_router
from app.routers import worker as worker_router

settings = get_settings()

# Python reads MIME types from the Windows registry, which can lack .webp or map
# .js to text/plain. Register the types the built sites rely on.
for _mime_type, _extension in (
    ("image/webp", ".webp"),
    ("image/svg+xml", ".svg"),
    ("video/mp4", ".mp4"),
    ("text/javascript", ".js"),
    ("text/css", ".css"),
    ("font/woff2", ".woff2"),
):
    mimetypes.add_type(_mime_type, _extension)

app = FastAPI(
    title="BRIGHT Door Step Car Wash API",
    version="1.0.0",
    openapi_url="/api/openapi.json",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token", "X-Idempotency-Key"],
)


@app.middleware("http")
async def security_and_cache_headers(request: Request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path.startswith(("/api/admin", "/api/worker", "/api/track", "/api/auth", "/api/customer")):
        response.headers["Cache-Control"] = "private, no-store"
        response.headers["Pragma"] = "no-cache"
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


@app.get("/api/health", tags=["health"])
def health(db: Session = Depends(get_db)):
    row = db.execute(text("SELECT current_database(), now()")).fetchone()
    return {
        "status": "ok",
        "service": "bright-api",
        "database": row[0] if row else None,
        "serverNow": row[1].isoformat() if row else None,
    }


app.include_router(auth_router.router)
app.include_router(customer_auth_router.router)
app.include_router(public_router.router)
app.include_router(worker_router.router)
app.include_router(admin_router.router)


@app.api_route("/api/{rest:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
def api_not_found(rest: str):
    return JSONResponse(
        status_code=404,
        content={"detail": {"code": "API_ROUTE_NOT_FOUND", "message": f"Unknown API endpoint: /api/{rest}"}},
    )


# Optional unified single-origin distribution serving (for local verification behind FastAPI).
# Strictly mounted AFTER all /api/* routes so API errors always return JSON.
if settings.serve_unified_dist:
    dist_dir = BACKEND_ROOT.parent / "frontend" / "dist"
    if dist_dir.exists():

        def _serve_spa_file(base_dir: Path, rel: str) -> FileResponse:
            clean_rel = rel.lstrip("/")
            if clean_rel:
                candidate = (base_dir / clean_rel).resolve()
                if candidate.is_relative_to(base_dir.resolve()) and candidate.is_file():
                    return FileResponse(candidate)
            return FileResponse(base_dir / "index.html")

        @app.api_route("/admin", methods=["GET", "HEAD"], include_in_schema=False)
        @app.api_route("/admin/", methods=["GET", "HEAD"], include_in_schema=False)
        @app.api_route("/admin/{full_path:path}", methods=["GET", "HEAD"], include_in_schema=False)
        def serve_admin(full_path: str = ""):
            return _serve_spa_file(dist_dir / "admin", full_path)

        @app.api_route("/worker", methods=["GET", "HEAD"], include_in_schema=False)
        @app.api_route("/worker/", methods=["GET", "HEAD"], include_in_schema=False)
        @app.api_route("/worker/{full_path:path}", methods=["GET", "HEAD"], include_in_schema=False)
        def serve_worker(full_path: str = ""):
            return _serve_spa_file(dist_dir / "worker", full_path)

        @app.api_route("/{full_path:path}", methods=["GET", "HEAD"], include_in_schema=False)
        def serve_customer(full_path: str = ""):
            return _serve_spa_file(dist_dir, full_path)
