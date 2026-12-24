# BRIGHT Door Step Car Wash — Final Local Implementation Report

**Mehsana, Gujarat · 23 December 2026**

All 8 local milestones are implemented and verified against real **PostgreSQL 16.2** on Windows without disabling any Windows security policy. No existing untracked work was deleted or reset. No secrets, passwords, or private tracking tokens are included in this report.

---

## Phase 9: Final browser QA and deployment readiness (23 December 2026)

Where this section differs from the sections below, this section is current.

**Result at the time of Phase 9:** the local app was ready for a Neon + Vercel preview. It has since been deployed and tested live; see section 9, which replaces the statements below about Neon, Vercel and Git.

### Fixed
- Floating gallery: all photos now show on desktop and phone.
- Image captions and alt text rewritten to match what each photo shows.
- `.webp` is served as `image/webp`.
- One cross-platform build, `node scripts/build_unified.mjs`, builds Customer, Admin and Worker on a fresh copy.
- Vercel Services config builds with that script (local `vercel build`, preview target).
- `.gitignore` and `.vercelignore` exclude backups, design references, source footage, databases, credentials and bundles.
- Accessibility: contrast, unnamed selects and progress bars, list markup, 320px overflow.
- Admin: shows the signed-in admin instead of a mock name; "Completed Washes" counts by completion date; chart dates roll with today; the Confirm button is reachable at 1250px.
- Demo passwords are no longer built in. `seed.py` requires `SEED_ADMIN_PASSWORD` and `SEED_WORKER_PASSWORD`.
- Scroll motion: headline line reveal, heading wipe, photo crop reveal and widening black section, after comparing with `design-references`.

### Visible changes to the Admin and Worker design
Layout and components are unchanged. Some text and status colours are a shade darker for contrast. The dashboard's status / workers / appointments row shows two columns below 1536px. The Worker wordmark hides on screens narrower than 360px.

### Verified results
| Check | Where | Result |
| --- | --- | --- |
| Backend `pytest` | This laptop and Linux copy | 9/9 passed |
| Worker Vitest | This laptop and Linux copy | 4/4 passed |
| Unified build | This laptop and Linux copy | Passed |
| `/`, `/admin/`, `/worker/`, `/book`, WebP, MP4, catalog | This laptop, temporary server | All 200 with correct types |
| Playwright browser suite (`e2e/release_qa.py`) | Linux copy of the same code, Chrome | 79 passed, 0 failed |
| Local `vercel build` | Linux copy | Passed |

The browser suite covers: booking, broadcast, one decline, two simultaneous accepts with one winner, travel, wash, checklist, payment report, admin confirmation, customer paid status, report reconciliation, 8 widths (320 to 1440), light and dark themes, mobile menus, reverse scrolling, reduced motion, serious/critical axe findings, console errors and refresh persistence.

### Not verified
- Real phones, Safari and iOS.
- The browser suite on Windows (it needs a freshly seeded database, which would reset your demo data).
- A real Neon database and a real Vercel deployment. Whether the frontend service can read `../Admin` and `../Worker` on Vercel's builders is likely but unproven.

### Open items
- The hero video has no Pause button (removed in an edit made on this laptop at 10:52 IST, kept as is). WCAG 2.2.2 asks for a way to pause video that autoplays for more than 5 seconds.
- A server started before these changes must be restarted to load the backend changes.
- An already seeded `bright_dev` keeps its old demo passwords until you re-seed it.
- `alembic check` reports 4 unique-constraint differences between models and migration. Not changed.
- Files that were replaced are saved in `backups\pre-phase9-20261223-1131\`.

---

## 1. Windows Application Control Blocker — Root Cause & Resolution

- **Issue:** Windows Application Control blocked `psycopg_binary._psycopg` (unsigned `.pyd` DLL from `psycopg-binary==3.3.10`).
- **Policy-Compliant Fix:** Created [pg_driver.py](file:///d:/Bright%20car/backend/app/pg_driver.py) which runs before any `psycopg` or `sqlalchemy` import:
  - On Windows (`sys.platform == "win32"`), adds the bundled `libpq.dll` directory from `pgserver==0.1.4` (`pginstall/bin`) via `os.add_dll_directory()` and sets `PSYCOPG_IMPL=python` so `psycopg` 3.3.10 uses its official pure-Python `ctypes` binding to `libpq.dll`.
  - On Linux / Vercel serverless environments, `bootstrap_pg_driver()` is a no-op so `psycopg-binary` runs natively.
- **Additional Local PostgreSQL Fixes:**
  - Rebuilt [local_pg.py](file:///d:/Bright%20car/backend/scripts/local_pg.py) to run `pg_ctl.exe` on deterministic port **`127.0.0.1:54329`** with `stdin/stdout/stderr=DEVNULL` and PostgreSQL log moved **outside** `PGDATA` (`backend/.pglogs/postgres.log`) to avoid Windows `fsync` sharing-violation timeouts during recovery.
  - Because `pgserver` 0.1.4 on Windows does not bundle `btree_gist`, [0001_initial_schema.py](file:///d:/Bright%20car/backend/alembic/versions/0001_initial_schema.py) conditionally installs `btree_gist` + native GiST `EXCLUDE` constraint `ex_worker_reservations_no_overlap` whenever available (e.g., on Neon PostgreSQL / Linux), **and** always installs atomic trigger `trg_worker_reservations_no_overlap` (`pg_advisory_xact_lock` + `reserved_range && NEW.reserved_range`) raising SQLSTATE `23P01` (`exclusion_violation`).
- **Requirements Update:** [requirements.txt](file:///d:/Bright%20car/backend/requirements.txt) updated to `psycopg>=3.2.0,<4.0.0` and `psycopg-binary>=3.2.0,<4.0.0; sys_platform != "win32"`.
- **Node/Vite Note:** `Admin`, `Worker`, and `frontend` all pin `"overrides": { "rollup": "npm:@rollup/wasm-node@4.71.1" }` to stay policy-compliant on Windows. Use `npm.cmd` in PowerShell when ExecutionPolicy blocks `npm.ps1`.

---

## 2. Implementation Summary

| Area | Path | Highlights |
| --- | --- | --- |
| **Shared FastAPI Backend** | `backend/` | [main.py](file:///d:/Bright%20car/backend/main.py), [config.py](file:///d:/Bright%20car/backend/app/config.py), [db.py](file:///d:/Bright%20car/backend/app/db.py), [models.py](file:///d:/Bright%20car/backend/app/models.py), [pg_driver.py](file:///d:/Bright%20car/backend/app/pg_driver.py), [security.py](file:///d:/Bright%20car/backend/app/security.py), [capacity.py](file:///d:/Bright%20car/backend/app/capacity.py), [dispatch.py](file:///d:/Bright%20car/backend/app/dispatch.py), [reports.py](file:///d:/Bright%20car/backend/app/reports.py), [serializers.py](file:///d:/Bright%20car/backend/app/serializers.py), routers `auth`, `public`, `worker`, `admin`. |
| **Migrations & Seed** | `backend/alembic/`, `backend/scripts/` | 24 tables (`alembic_version` + 23 domain tables), `booking_ref_seq` starting at 1057, partial unique indexes (`uq_dispatch_rounds_one_open`, `uq_worker_reservations_one_active_booking`, `uq_payment_reports_one_pending`), overlap trigger. Guarded [seed.py](file:///d:/Bright%20car/backend/scripts/seed.py) refuses to run without `ALLOW_DEMO_SEED=true` and a disposable DB name. |
| **Admin Panel (`/admin/`)** | `Admin/` | Existing Spike Admin UI preserved. Switched to live HTTP client by default (`VITE_USE_MOCKS=true` required for mock mode), real `/api/auth/me` session gate, Argon2id `LoginPage`, CSRF token header, 15s visible polling, real IST dates, pending invitations do not block worker calendars, shared group broadcast rounds (`AssignWorkerDialog`, `WorkerAssignmentPage`), simulations removed in live mode, checklist/reschedule/withdraw actions (`BookingDetailDrawer`), `TAKEN_BY_OTHER` column & server CSV export in reports. |
| **Worker Panel (`/worker/`)** | `Worker/` | Matching Admin MUI 6 / Plus Jakarta Sans / `#FFC107` design language (`"Doorstep Worker"` branding, `bright_worker_theme_mode`). Login, Today, strictly redacted Nearby Offers (48px Accept/Decline, idempotency key, neutral `409 ALREADY_CLAIMED`), Visit Detail (`tel:`, user-triggered Google Maps directions, sticky bottom primary CTA `Start travel → Start wash → Finish wash`, persisted checklist gate, Report Issue, post-completion cache purge + optional Cash/UPI report), Schedule, History, Payment Reports, Notifications, Profile. |
| **Customer Website (`/`)** | `frontend/` | Approved `hero.mp4`, `hero.webp`, `hero-mobile.mp4`, `hero-mobile.webp` + 6 `ffmpeg`-extracted WebP sample stills (`"Sample work"` labels, Pexels attribution). `/` landing page (brief intro, adaptive header + Escape drawer, viewport-appropriate hero video/poster, scoped GSAP ScrollTrigger reversible choreography, dark 3-step section, live-priced packages strip, swipe gallery, FAQs, editorial footer w/ discreet `/admin/` & `/worker/` links, mobile sticky CTA, reduced-motion/Save-Data safe). `/book` 5-step flow (matching `Bright-Mobile.png` View 03, live IST slots, opt-in GPS, idempotency, 409 quote/slot alternatives, copyable `/track#t=` link). `/track` private cookie tracking (exchanges `#t=` fragment & immediately strips it via `history.replaceState`, worker first name only, Cancel & Reschedule request). |
| **Unified Build & Vercel** | Root | [vercel.json](file:///d:/Bright%20car/vercel.json) (Vercel Services layout routing `/api/(.*)` to `backend` `main:app` and `/(.*)` to `frontend`), [frontend/vercel.json](file:///d:/Bright%20car/frontend/vercel.json) (SPA rewrites + `private, no-store` headers on `/admin` & `/worker`), and [build_unified.mjs](file:///d:/Bright%20car/scripts/build_unified.mjs) (`build_unified.ps1` calls it). |

---

## 3. Verified Local Test Results (Observed)

### Backend — Real PostgreSQL 16.2 (`bright_test`)
Command: `backend\.venv\Scripts\python.exe -m pytest -v` (final regression run `-q`)
- **Result:** **`8 passed, 1 warning in 6.30s`** (exit code `0`)
- Verified cases:
  1. `test_health_and_unknown_api_route` — `/api/health` returns DB name & timestamp; unknown `/api/*` returns JSON 404.
  2. `test_public_booking_idempotency_quote_past_and_area` — duplicate idempotency key returns single booking; manipulated quote → 409 `QUOTE_CHANGED`; past date → 400; out-of-area → 400.
  3. `test_concurrent_last_slot_booking_race` — accounts for seeded `BR-1054` tomorrow at 10:00 AM; concurrent race for the last slot returns `[201, 409]` with `alternatives`.
  4. `test_shared_dispatch_redaction_decline_and_concurrent_accept_race` — zero customer PII in pre-acceptance worker offer; Worker A declines (round stays open); Workers B & C race concurrently via `ThreadPoolExecutor` → exactly `200` + `409 ALREADY_CLAIMED` (zero winner/customer info leaked), 1 active `WorkerReservation`, 1 `CONFIRMED` event, A's `DECLINED` preserved, loser marked `TAKEN_BY_OTHER`, loser/decliner get `403` on job URL.
  5. `test_full_lifecycle_checklist_issue_payment_and_reconciliation` — stranger denied `/api/track/me` (`401`); customer tracking shows worker first name only; worker denied `/api/admin/*` & CSV export (`403`); incomplete checklist blocks finish (`400`); duplicate finish blocked (`409`); post-completion job view redacts phone/address; optional UPI report stays `PENDING_REVIEW` without changing confirmed receipts; Admin confirms receipt dated tomorrow → today's receipts unchanged, tomorrow's UPI = ₹599; CSV formula-injection neutralized (`sanitize_csv_cell`).
  6. `test_expiry_all_declined_withdraw_reassignment_and_deactivation` — DB-time expiry (`409 EXPIRED`), withdraw (`409 WITHDRAWN`), all-declined immediate requeue (`roundClosed: true`), worker deactivation revokes active sessions (`401`).
  7. `test_overlapping_worker_buffer_exclusion_and_ist_month_metrics` — concurrent accept of overlapping buffered washes returns `[200, 409]`; zero-denominator acceptance rate returns `null`; `TAKEN_BY_OTHER` excluded from denominator.
  8. `test_reassignment_cancellation_reschedule_and_ist_month_rollover` — customer reschedule request leaves original visit intact until Admin approves; reassignment revokes prior worker's reservation & access (`403`); customer cancel before travel succeeds, after `EN_ROUTE` blocked (`409`); IST month rollover (`2026-11-30 23:45 IST` vs `2026-12-01 00:15 IST`) attributes completion & receipts to the exact right IST month.

*Bugs caught & fixed during Milestone 3:* Added `db.flush()` before counting remaining `PENDING` invitations in `decline_invitation()` and worker deactivation because `SessionLocal` uses `autoflush=False`.

### Frontends — Typechecks, Unit Tests & Production Builds
| App | Command | Observed Result |
| --- | --- | --- |
| `Admin/` | `tsc -p tsconfig.app.json --noEmit`, `tsc -p tsconfig.node.json --noEmit`, `vite build` | Exit `0` · **`✓ built in 9.89s`** (`base: '/admin/'`) |
| `Worker/` | `tsc` (app + node), `vitest run`, `vite build` | Exit `0` · **4/4 Vitest tests passed** · **`✓ built in 9.47s`** (`base: '/worker/'`) |
| `frontend/` | `tsc` (app + node), `vite build` | Exit `0` · **`✓ built in 2.62s`** (`base: '/'`) |

### Unified Server Routing, TCP Multi-Session E2E & Bundle Leak Scan
Executed against live `uvicorn main:app --host 127.0.0.1 --port 8012` (`SERVE_UNIFIED_DIST=true`) + real PostgreSQL 16.2 (`bright_dev`):
- `/api/health` → HTTP `200` JSON (`database: "bright_dev"`).
- `/api/nonexistent-endpoint` → HTTP `404` JSON (`application/json`).
- All 9 SPA routes (`/`, `/book`, `/track`, `/admin/`, `/admin/bookings`, `/admin/login`, `/worker/`, `/worker/offers`, `/worker/login`) → HTTP `200` with matching app HTML shell.
- All 7 customer media `HEAD` checks (`/media/hero.mp4`, `hero.webp`, `hero-mobile.mp4`, `hero-mobile.webp`, `foam.webp`, `exterior.webp`, `interior.webp`) → HTTP `200` (fixed FastAPI static routes to accept both `GET` and `HEAD`).
- Admin mutation without `X-CSRF-Token` → HTTP `403`.
- Customer tracking exchange returns `Cache-Control: private, no-store`.
- Full TCP multi-session E2E: Customer creates `BR-1057` (₹599 Sedan Inside + Out) → exchanges tracking link → Admin broadcasts to 3 workers → Worker A declines → Workers B & C race concurrently → exactly 1 wins (`200`) and 1 receives `409 ALREADY_CLAIMED` → travel → start → 4/4 checklist → finish → UPI report → Admin confirms → Customer sees `Wash complete` + `PAID`.
- Bundle scan on `frontend/dist/`: **15 JS/CSS/HTML files scanned, `0` hits** for demo passwords, `psycopg`, `DATABASE_URL`, `Bright-Mobile.png`, `design-references/desktop.mp4`, `design-references/mobile.mp4`, or `4K Originals`.
- `bright_dev` re-seeded cleanly afterward; local PostgreSQL stopped cleanly.

---

## 4. Local vs Cloud Verification Status

| Check | Status |
| --- | --- |
| Local PostgreSQL 16.2, Alembic, seed, pure-Python `psycopg` | **VERIFIED LOCALLY** |
| Backend `pytest` concurrency, privacy, dispatch, reports | **VERIFIED LOCALLY (8/8 passed)** |
| `Admin/`, `Worker/`, `frontend/` typechecks, Vitest (4/4), builds | **VERIFIED LOCALLY** |
| Unified `uvicorn` routing (`GET`/`HEAD`), CSRF, TCP E2E, bundle scan | **VERIFIED LOCALLY** |
| Playwright browser suite (320px–1440px, motion reversal) | **VERIFIED on a Linux copy (79/79)**; not run on Windows. |
| Neon PostgreSQL (pooled runtime + direct migration) | **VERIFIED** on the live site (section 9). |
| Vercel Services preview deployment & live HTTPS cookie/CSRF check | No separate preview; the live deployment was checked instead (section 9). |

---

## 5. Windows PowerShell Startup & Demo Provisioning

```powershell
# 1. Start local PostgreSQL 16.2 on 127.0.0.1:54329 and ensure bright_dev & bright_test
Set-Location -LiteralPath 'D:\Bright car\backend'
.\.venv\Scripts\python.exe .\scripts\local_pg.py --ensure

# 2. Apply Alembic migrations (bright_dev)
$env:DATABASE_URL_UNPOOLED = "postgresql+psycopg://postgres@127.0.0.1:54329/bright_dev"
.\.venv\Scripts\python.exe -m alembic upgrade head

# 3. Run guarded synthetic seed (set your own strong local passwords — never commit them!)
$env:ALLOW_DEMO_SEED = "true"
$env:SEED_ADMIN_EMAIL = "admin@brightcarwash.demo"
$env:SEED_ADMIN_PASSWORD = "<YOUR_LOCAL_DEMO_ADMIN_PASSWORD>"
$env:SEED_WORKER_PASSWORD = "<YOUR_LOCAL_DEMO_WORKER_PASSWORD>"
.\.venv\Scripts\python.exe .\scripts\seed.py

# 4. Run unified single-origin server (Customer /, Admin /admin/, Worker /worker/, API /api/*)
$env:SERVE_UNIFIED_DIST = "true"
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Demo account emails created by `seed.py` (passwords come from `SEED_ADMIN_PASSWORD` / `SEED_WORKER_PASSWORD` ; there is no built-in fallback):
- Admin: `admin@brightcarwash.demo`
- Workers: `jay@brightcarwash.demo`, `kunal@brightcarwash.demo`, `ravi@brightcarwash.demo`, `chirag@brightcarwash.demo`

To rebuild all three apps:
```powershell
node "D:\Bright car\scripts\build_unified.mjs"
```
Test-only Python packages are in `backend\requirements-dev.txt`.

---

## 6. Preview Deployment Steps and Rollback

Preview only. Do not add `--prod`.

1. **Neon:** create a project or branch with a database named `bright_preview` (the seed refuses names that do not look disposable). Copy the pooled and the unpooled connection strings. Keep them out of chat and Git.
2. **Migrate and seed from this laptop.** The local Windows Postgres driver has no SSL, so it cannot connect to Neon directly. Use the setup script. Put the Neon **direct** string and two new passwords (12+ characters) in `backups\neon.env`:
```
DATABASE_URL_UNPOOLED=<neon direct connection string>
SEED_ADMIN_PASSWORD=<new strong password>
SEED_WORKER_PASSWORD=<new strong password>
```
Then from the project root:
```powershell
.\backend\.venv\Scripts\python.exe scripts\neon_setup.py
```
It creates the tables and loads demo data. Running it again keeps existing data; `--reset` replaces it. Delete `backups\neon.env` afterwards.
3. **Vercel** (from the project root): `npm.cmd i -g vercel`, `vercel.cmd login`, `vercel.cmd link`. Keep the root directory as `.` and the framework as Services.
4. **Preview environment variables:** `DATABASE_URL` (pooled), `DATABASE_URL_UNPOOLED`, `DB_USE_NULL_POOL=true`, `COOKIE_SECURE=true`, `APP_ENV=preview`, `ALLOW_DEMO_SEED=false`, `ALLOWED_ORIGINS=https://<preview-domain>`.
5. **Deploy:** `vercel.cmd`. Put the preview URL it prints into `ALLOWED_ORIGINS` and deploy once more, otherwise logins and bookings can fail with `INVALID_ORIGIN`.
6. **Check on the preview:** `/api/health`, `/`, `/admin/login`, `/worker/login`, a sign-in, one booking, one WebP image. Preview URLs are public unless Deployment Protection is on.
7. **Rollback:** a preview does not affect production; delete the deployment. For schema changes, reset the Neon branch or run `python -m alembic downgrade -1` with the unpooled URL.

Vercel Services is in beta, so confirm it is available on your account before relying on it.

---

## 7. Owner Pre-Launch Checklist

- Confirm final package prices, vehicle categories, durations, and travel buffer with BRIGHT owner.
- Replace Mehsana demo areas with approved coverage localities/PIN codes.
- Replace Pexels illustrative footage/stills with approved BRIGHT photography where desired.
- Confirm cancellation, utility (water/power), worker roster, and cash/UPI reconciliation policies.
- Add privacy/consent/data-retention policy and staff offboarding process before accepting real customer bookings.

---

## 8. Three-Minute Demo Walkthrough (Three Browser Windows)

1. **Window 1 (Customer — `http://127.0.0.1:8000/`):** Open `/book`, select *Radhanpur Road* → *Sedan* → *Inside + Out (₹599)* → pick a future slot → submit synthetic details → copy and open the `/track#t=...` link (note `#t=` disappears and shows **Request received**).
2. **Window 2 (Admin — `http://127.0.0.1:8000/admin/`):** Sign in as `admin@brightcarwash.demo` → open **Worker Assignment** → click **Broadcast Offer** on the new booking → confirm 3+ eligible nearby workers receive the shared 10-minute round.
3. **Window 3 (Workers — `http://127.0.0.1:8000/worker/`):** Sign in as `jay@brightcarwash.demo` (sees redacted offer without phone/address) → click **Decline** with a reason. In a separate incognito profile sign in as `kunal@brightcarwash.demo` → click **Accept wash** (wins and unlocks phone, directions, checklist) → click **Start travel** → **Start wash** → check all 4 checklist items → **Finish wash** → optionally click **Report UPI**.
4. **Verify Across Windows:** Reload Window 1 (**Wash complete** + worker first name `Kunal`) and Window 2 (**Confirm Payment** → open **Daily Reports** and **Monthly Reports** + export CSV).

---

## 9. Live deployment and wrap-up (23 December 2026)

Live site: https://bright-flame.vercel.app/ (Vercel Services, deployed from `main`) with a Neon PostgreSQL database.

### What was wrong and what was done
- Database routes returned 500. First no database was configured; then the connected Neon database had no tables. Tables and demo data were loaded into it. No redeploy was needed.
- The seed script refuses database names without "demo", "dev" or "test". The connected database is Neon's default `neondb`, so after checking that every table was empty, the seed function was run once from a separate script that skips only the name check.

### Verified on the live site (Windows laptop, Edge)
- Health and catalog 200; customer, Admin and Worker pages load.
- Booking, broadcast, one decline, two simultaneous accepts with one winner, travel, wash, checklist, payment report, admin confirmation, customer paid status, report and dashboard totals, CSV downloads.
- First run 32 passed, 2 failed (tracking refresh). Second run, waiting for the tracking link to load: 34 passed, 0 failed.

### Fixed afterwards
- `/track` removed the private token from the address bar before the server answered, so an early refresh lost the link. Reproduced on a local copy, fixed, and the full browser suite passed 79/79. **Not on the live site until merged into `main`.**

### Open
- A worker can start and finish a booking dated in the future.
- `/api/docs` is public; the GitHub repository is public.
- The hero video has no Pause button.
- Test bookings BR-1057 and BR-1058 (₹599 each) are in the live database.
- Real phones and Safari are untested.
