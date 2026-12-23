# BRIGHT Door Step Car Wash: complete work record

As of 23 December 2026. Mehsana, Gujarat.
Live site: https://bright-flame.vercel.app/ (customer), `/admin/`, `/worker/`.

A doorstep car wash booking and dispatch app: a customer website, an admin panel, a worker panel and one shared API.

## Read this first: known gaps

| Gap | Effect |
| --- | --- |
| All prices, areas, hours and buffers are demo assumptions | Confirm them with the business before real customers book |
| A worker can start and finish a booking scheduled for a later date | The job is recorded as completed before its visit day |
| No SMS, WhatsApp or email messages are sent | The customer only has the private tracking link; staff see in-app notifications |
| No online payment | Workers report cash or UPI, and the admin confirms it |
| The hero video has no Pause button | Fails WCAG 2.2.2 for autoplaying video |
| `/api/docs` and `/api/openapi.json` are public on the live site | Anyone can read the API description |
| No privacy, consent or data retention policy | Needed before collecting real customer details |
| Not tested on real phones, Safari or iOS | Behaviour there is unknown |
| `alembic check` reports 4 unique constraint differences between models and migration | Not changed |
| The live database holds two test bookings, BR-1057 and BR-1058 ("TEST Claude QA", ₹599 each, completed and paid) | 23 December reports include ₹1,198 of test money |

Also check: a public GitHub repository exposes this source code, and Vercel's Hobby plan is for non-commercial use only.

## Technology

| Part | Folder | Built with |
| --- | --- | --- |
| Customer website | `frontend/` | Vite, React, TypeScript, GSAP ScrollTrigger |
| Admin panel | `Admin/` | React, TypeScript, MUI 6 |
| Worker panel | `Worker/` | React, TypeScript, MUI 6 |
| API | `backend/` | FastAPI, SQLAlchemy 2, psycopg 3, Alembic, PostgreSQL |
| Hosting | `vercel.json` | Vercel Services (beta) with a Neon PostgreSQL database |

## Features

### Customer website

**Home page (`/`)**
- Cinematic hero video, with a separate phone version and poster images, and a short intro.
- Scroll motion that reverses when scrolling back: hero shrink, headline reveal, heading wipe, photo crop reveal, widening dark section, floating photo gallery.
- "How it works" steps, wash packages with live prices, sample work gallery, FAQs, footer with staff portal links.
- Menu with call, WhatsApp and Instagram links, a sticky Book button on phones.
- Reduced motion and data saver settings turn off the motion and video.

**Booking (`/book`), five steps**
1. Coverage area, with optional location detection.
2. Vehicle category and wash package.
3. Date and time slot (India time).
4. Visit details: name, phone, car model, address.
5. Review and send, then a private tracking link that can be copied.

If the slot fills up meanwhile, other slots are offered. If the price changes, the customer is asked to review it. A repeated submit does not create a second booking.

**Tracking (`/track`)**
- Opened only through the private link. A reference number or phone number is not enough.
- Status timeline, date and time, area, vehicle, worker's first name, payment status. Refreshes every 15 seconds.
- Cancel before the worker starts travelling.
- Request a new time. The original stays until the admin approves.

### Admin panel (`/admin/`)

- Email and password sign in, light and dark themes, search.
- **Dashboard:** today's bookings, pending assignments, active and completed washes, collections, outstanding payments, attention queue, revenue and cash against UPI charts, booking status, worker availability, upcoming visits, popular services, recent activity and bookings.
- **Bookings and calendar:** list, detail drawer with checklist, manual booking, reschedule, cancel, resolve reported issues.
- **Worker assignment:** send one offer to all eligible workers, withdraw it, reassign, approve or reject customer time requests.
- **Workers:** add and edit, shifts and areas, leave, activate or deactivate (deactivating signs the worker out).
- **Customers, wash packages, vehicle categories, service areas, company settings, profile.**
- **Payments:** confirm cash or UPI receipts, CSV export.
- **Daily and monthly reports** with CSV export.
- **Notifications.**

### Worker panel (`/worker/`)

- Email and password sign in, light and dark themes.
- **Today, Offers, Schedule, History, Payment reports, Notifications, Profile.**
- Offers show area, time, package and price only. Name, phone and address appear after accepting and are hidden again after finishing.
- **Job page:** call the customer, open directions, Start travel, Start wash, Finish wash. Finish stays locked until the package checklist is complete.
- Report a problem at the site, then report cash or UPI collected.

## Business rules in the API

- **First accept wins.** One offer round goes to every eligible worker. When two accept together, exactly one succeeds. A decline keeps the round open for the others.
- **Eligibility:** active account, area covered, inside shift hours, not on leave, no overlapping job including travel buffer.
- **Offer expiry:** 10 minutes by default.
- **Hours and slots:** 08:00 to 18:00, 30 minute steps, at least 60 minutes notice, up to 14 days ahead, 20 minute travel buffer (varies by area).
- **No double booking:** capacity locks per date plus a database rule against overlapping reservations.
- **Payments:** a worker's report counts nowhere until the admin confirms it. Reports use India time for day and month boundaries.

## Security

- Argon2id password hashing, HttpOnly session cookies, CSRF tokens, origin check.
- Sessions last 24 hours and can be revoked. Tracking sessions last 30 days.
- Rate limits per 5 minutes: sign in 25 per address and 12 per email, booking 20, tracking link 30.
- Admin, worker and customer routes are separated. Private responses are not cached.
- CSV exports are protected against spreadsheet formula injection.
- No built-in passwords. The seed script needs them from the environment.
- `.gitignore` and `.vercelignore` exclude backups, design references, source footage, databases, credentials and bundles.

## Demo data

| Package | Time | Hatchback | Sedan | SUV/MUV |
| --- | --- | --- | --- | --- |
| Exterior Wash | 40 min | ₹299 | ₹349 | ₹399 |
| Inside + Out | 60 min | ₹549 | ₹599 | ₹699 |
| Deep Clean | 120 min | ₹999 | ₹1,199 | ₹1,399 |

8 service areas (one paused), 4 workers (Jay, Kunal, Ravi, Chirag), 1 admin, 14 sample bookings. Demo emails end in `@brightcarwash.demo`. Passwords are not stored in this repository.

## Change history

### 1. First build (on top of the existing Admin design)
- PostgreSQL setup that works under Windows Application Control, schema migration and demo seed.
- FastAPI backend with sign in, booking, tracking, dispatch, checklist, payments, reports and CSV export.
- Admin panel moved from mock data to the live API.
- Worker panel and customer website built.
- Unified build and Vercel Services routing.

### 2. Final QA and deployment readiness (23 December)
- Fixed the floating gallery, which hid photos on phones and desktop.
- Rewrote image captions and alt text to match the photos.
- WebP images are served as `image/webp`.
- One build command for all three apps: `node scripts/build_unified.mjs`.
- Vercel configuration and routing checked, ignore files added.
- Accessibility: contrast, control labels, list markup, overflow at 320px.
- Admin shows the signed-in admin instead of a sample name, "Completed Washes" counts by completion date, chart dates follow today, and the payment Confirm button stays reachable at 1250px.
- The Admin dashboard's middle row shows two columns below 1536px. The Worker wordmark hides below 360px.
- Scroll motion extended (headline, headings, photo crop, dark section).
- Demo passwords removed from the code.
- Added `e2e/release_qa.py`, more backend tests and `requirements-dev.txt`.
- The hero Pause button was removed by a separate edit that day and left as it is.

### 3. Deployment and database (23 December)
- The site was deployed to Vercel from the `main` branch. Database routes failed because no database was set up.
- A Neon database was connected through Vercel environment variables (`DATABASE_URL`, `DB_USE_NULL_POOL`, `COOKIE_SECURE`, `ALLOWED_ORIGINS`).
- The connected database had no tables. They were created and demo data loaded. No redeploy was needed.
- Added `scripts/neon_setup.py`, because the Windows PostgreSQL driver used locally has no SSL support and Neon requires it.

### 4. Live testing and fix (23 December)
- Ran the whole booking flow on the live site.
- Found: refreshing the tracking page within a second or two of opening it lost the private link.
- Fixed in `frontend/src/pages/TrackPage.tsx`: the link stays in the address bar until the server answers. **This fix reaches the live site only when it is merged into `main` and deployed.**

## Test results

| Check | Where | Result |
| --- | --- | --- |
| Backend tests (`pytest`) | Windows laptop and Linux copy | 9/9 passed |
| Worker tests (Vitest) | Windows laptop and Linux copy | 4/4 passed |
| Full browser suite (`e2e/release_qa.py`), including the tracking fix | Linux copy, Chrome, local database | 79 passed, 0 failed |
| Booking flow on the live site, before the tracking fix | Windows, Edge | First run 32 passed, 2 failed (the tracking refresh). Second run, waiting for the link to load: 34 passed, 0 failed |

The browser suite covers booking, offer, decline, two simultaneous accepts, travel, wash, checklist, payment, customer status, reports, widths from 320 to 1440px, both themes, menus, reverse scrolling, reduced motion, serious accessibility errors and console errors.

## Run it locally (Windows PowerShell)

```powershell
cd backend
.\.venv\Scripts\python.exe scripts\local_pg.py --ensure
.\.venv\Scripts\python.exe -m alembic upgrade head

# seed once, with your own passwords
$env:ALLOW_DEMO_SEED = "true"
$env:SEED_ADMIN_PASSWORD = "<your password>"
$env:SEED_WORKER_PASSWORD = "<your password>"
.\.venv\Scripts\python.exe scripts\seed.py

cd ..
node scripts\build_unified.mjs
cd backend
$env:SERVE_UNIFIED_DIST = "true"
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Setup and deployment details are in `Bright-Final-Report.md`, and the progress log is in `Bright-Progress.md`.

## Before a real launch

1. Confirm prices, vehicle categories, durations, areas and travel buffer.
2. Replace sample footage and photos with BRIGHT's own where wanted.
3. Decide cancellation, water and power, roster and cash or UPI policies.
4. Add privacy, consent and data retention text.
5. Block starting a job before its date, restore a video Pause control, and decide whether API docs stay public.
6. Remove the test bookings or start from a clean database, with new passwords.
