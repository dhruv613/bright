# BRIGHT Door Step Car Wash — Progress Log

Last updated: 2026-12-23 ~14:25 IST (live site working and tested; work pushed for review)

## Phase 9: Final browser QA and deployment readiness

| Item | Status |
| --- | --- |
| Floating gallery, captions, alt text, WebP type | DONE |
| Cross-platform unified build, Vercel config, ignore files | DONE (local `vercel build` only) |
| Browser QA with independent contexts | DONE: 79/79 on a Linux copy of the same code |
| Regression on this laptop | DONE: pytest 9/9, Vitest 4/4, build, static types |
| Neon + Vercel preview | STEPS WRITTEN (final report section 6); waiting for the owner's go-ahead |

The paused note at the end of this file is history; its findings are fixed. Details and open items are in the Phase 9 section of [Bright-Final-Report.md](Bright-Final-Report.md).

## Milestone Status

| # | Milestone | Status | Verified Outcome |
| --- | --- | --- | --- |
| 1 | PostgreSQL driver & connection | DONE | Pure-Python `psycopg 3.3.10` (`PSYCOPG_IMPL=python`) + `pgserver` 0.1.4 `libpq.dll` bootstrap in `backend/app/pg_driver.py`. No Windows security disabled. PostgreSQL 16.2 runs cleanly on fixed `127.0.0.1:54329` with log outside `PGDATA` (`backend/.pglogs/postgres.log`). |
| 2 | Alembic migrations & synthetic seed | DONE | `0001_initial_schema` migrated cleanly on both `bright_dev` and `bright_test` (24 tables, `booking_ref_seq`, partial unique indexes, `trg_worker_reservations_no_overlap` trigger raising SQLSTATE `23P01`, plus conditional native `btree_gist` `EXCLUDE` constraint when available). Guarded `seed.py` loaded 2 IST months of synthetic demo data into `bright_dev` (5 accounts, 4 workers, 8 areas, 3 packages, 14 bookings). |
| 3 | FastAPI backend & PostgreSQL tests | DONE | Complete routers (`auth`, `public`, `tracking`, `worker`, `admin`, `reports`) + `main.py` with Argon2id, revocable sessions, CSRF, rate limits, idempotency, capacity advisory locks, shared group dispatch, checklist gate, reporting reconciliation & formula-safe CSV export. **8/8 pytest tests PASSED in 6.30s** (final regression run) on real PostgreSQL 16.2 (`bright_test`). |
| 4 | Admin live API integration | DONE | Existing Spike Admin UI preserved. `base: '/admin/'`, `basename="/admin"`, real `/api/auth/me` session gate, email/password `LoginPage`, CSRF header, 15s polling, real IST dates, shared group broadcast rounds (`AssignWorkerDialog`, `WorkerAssignmentPage`), simulations removed in live mode, checklist/reschedule/withdraw actions (`BookingDetailDrawer`), `TAKEN_BY_OTHER` & server CSV export in reports. Both `tsc` checks + `vite build` **PASSED in 9.89s**. |
| 5 | Worker panel build | DONE | Built `Worker/` matching Admin visual language (`"Doorstep Worker"`, `base: '/worker/'`, `basename="/worker"`, `bright_worker_theme_mode`, Rollup wasm override). Login, Today, redacted Nearby Offers (48px Accept/Decline, idempotency key, neutral 409 `ALREADY_CLAIMED`), Visit Detail (`tel:`, user-triggered Google Maps directions, sticky stage CTA, persisted checklist gate, Report Issue, post-completion redaction + optional Cash/UPI report), Schedule, History, Payment Reports, Notifications, Profile. Both `tsc` checks + **4/4 Vitest** + `vite build` **PASSED in 9.47s**. |
| 6 | Customer website build | DONE | Built `frontend/` (`base: '/'`, Rollup wasm override) with approved `hero.mp4`, `hero.webp`, `hero-mobile.mp4`, `hero-mobile.webp`, and 6 `ffmpeg`-extracted Pexels sample stills (`"Sample work"` labels). Implemented `/` (brief intro, adaptive header + Escape drawer, viewport-appropriate video/poster, scoped GSAP ScrollTrigger reversible choreography, dark 3-step section, live-priced packages strip, swipe gallery, FAQs, editorial footer w/ discreet `/admin/` & `/worker/` links, mobile sticky CTA, reduced-motion/Save-Data safe), `/book` (5-step flow matching `Bright-Mobile.png` View 03, live IST slots, opt-in GPS, idempotency, 409 quote/slot alternatives, confirmation + copyable `/track#t=` link), `/track` (fragment exchange to HttpOnly cookie, strips fragment, worker first name only, Cancel & Reschedule request). Both `tsc` checks + `vite build` **PASSED in 2.62s**. |
| 7 | Unified build & Vercel routing | DONE | Created `vercel.json` (Vercel Services layout), `frontend/vercel.json` (SPA rewrites + `no-store` headers on `/admin` & `/worker`), and `scripts/build_unified.ps1`. Assembled `frontend/dist/` with `/admin/` and `/worker/`. Fixed FastAPI unified static routes to accept both `GET` and `HEAD`. |
| 8 | E2E verification & final report | DONE | Live `uvicorn` (`SERVE_UNIFIED_DIST=true`) + PostgreSQL 16.2 TCP check PASSED: `/api/health` 200 JSON, `/api/nonexistent-endpoint` 404 JSON, 9 SPA routes 200, 7 media `HEAD` checks 200, CSRF 403 enforcement, full multi-session TCP E2E race & ₹599 lifecycle, bundle leak scan (**15 files, 0 hits**), clean `bright_dev` re-seed, and final **8/8 pytest regression PASSED in 6.30s**. |

## External checks pending at milestone 8 (see Phase 9 above for current state)
- Automated Playwright browser screenshots / responsive visual-diff checks (Playwright is not installed locally).
- Vercel preview deployment & Neon PostgreSQL branch verification (Vercel CLI is not installed locally; no cloud credentials configured).

See [Bright-Final-Report.md](Bright-Final-Report.md) for the complete handoff, setup commands, rollback plan, owner checklist, and 3-minute demo walkthrough.

## Paused - 2026-12-23 ~10:00 IST (Claude; user asked to stop until they say "continue")

Claude changed no source file. Added only: backups\ (two source backups) and this note.

Checked by Claude after Antigravity finished:
- Backend pytest on this PC: 8/8 passed (run `alembic upgrade head` on bright_test first on a fresh database).
- On a copy (Linux): typecheck and build pass for Admin, Worker, frontend; Worker vitest 4/4.
- Website renders on desktop and phone sizes; hero video plays on both.
- Browser: customer booking works end to end to the private tracking page; admin sign-in works.

Found, not fixed:
- Floating gallery before the footer: no images visible on phone; the large centre image is missing on desktop.
- Some photo captions do not match the photo (for example "cabin vacuuming" on a roof-wipe still).

Not yet tested in a browser: admin broadcast, worker accept/decline/checklist, payment, reports, Spyker motion comparison.

Next step: finish the three-panel browser test, fix the two website findings, then update Bright-Final-Report.md.
Note: backups\ is not in .gitignore; add it before any git commit.

## Live deployment check - 2026-12-23 ~13:20 IST

https://bright-flame.vercel.app/ is deployed, but /api/health and /api/public/catalog return 500: the backend cannot connect to a database, so booking and sign-in do not work. Customer pages, hero video and Admin/Worker sign-in pages load. The GitHub repository is public; /api/docs is public. Nothing on Vercel or Neon was changed.

## Live site fixed, tested and wrapped up - 2026-12-23 ~14:25 IST

This replaces the 13:20 note above.

- The site failed because its Neon database had no tables. Schema and demo data were loaded; `/api/health` and `/api/public/catalog` answer 200.
- Booking flow on the live site (Windows, Edge): first run 32 passed, 2 failed; second run 34 passed, 0 failed.
- The 2 failures came from a real bug: refreshing `/track` right after opening the private link lost it. Fixed in `TrackPage.tsx`; full browser suite on a local database 79/79.
- Test data left in the live database: BR-1057 and BR-1058 ("TEST Claude QA"), completed and paid.
- Pushed to branch `wrap-up-2026-12-23` (draft pull request 1). The fix reaches the live site only after a merge into `main`.
- Full feature list, history and gaps: [work.md](work.md).
