# Bright Worker · Antigravity prompts

**Project root** `D:\Bright car` · **Worker app** `D:\Bright car\Worker` · **Reference** `D:\Bright car\Admin`

Open the main project folder in Antigravity. Paste the starter below for a complete Worker frontend demo. Alternatively, send prompts 1–4 individually in the same conversation. Prompts 5–7 cover a separate integration phase that changes other parts of the project.

## Start here · Worker frontend only

```text
Work in D:\Bright car. Read D:\Bright car\Worker\Worker-Research.md and D:\Bright car\Worker\Antigravity-Prompts.md. Execute prompts 1 through 4 in that order, including implementation, verification and fixes. Stop after prompt 4. Preserve these documents. Write only inside D:\Bright car\Worker. Treat Admin and all other directories as read-only. Inspect the actual Admin theme and layout before building.

Bright's current decision overrides the older single-worker rule. Send one shared offer to eligible nearby workers. The first valid server-confirmed acceptance wins. Completion requires a package checklist. Cash or UPI reporting is optional and Admin confirms receipts. Use the current dispatch rules from Worker-Research.md. Build a functional, clearly labeled synthetic demo using a replaceable service adapter. Never claim the three apps are connected in demo mode. End with the local URL, commands, test results and remaining integration work.
```

## 1 · Match the current Admin design

```text
Build Bright Door Step Car Wash's worker web app. Read Worker/Worker-Research.md first. Preserve the existing Worker documents. Only create or edit files under D:\Bright car\Worker. Inspect existing work before scaffolding. Keep this directory as the app root. Do not create a nested Worker folder, empty the directory, copy node_modules or dist, modify Admin, install globally, commit or deploy.

Inspect Admin/package.json, index.html, vite.config.ts, tsconfig files and src/theme/*. Read src/components/layout/{AdminLayout,Sidebar,Header,navigation}, src/components/common/{BrightLogo,AppCard,PageHeader,StatCard,StatusChip,ConfirmDialog,EmptyState,Skeletons,ToastProvider} and the dashboard, assignment and login pages. Reuse the actual presentational code locally where suitable. Remove dependencies on admin hooks, data, routes and permissions. No runtime imports from ../Admin. Use the project's compatible versions of Vite, React 18, strict TypeScript, MUI 6, Emotion, Tabler, React Router, TanStack Query, React Hook Form and Zod. Check Admin's Rollup override if the local Windows build needs it. Provide a lockfile, .gitignore and dev, build, typecheck, lint and test scripts that actually run.

Match Plus Jakarta Sans, original Bright car mark, two-tone wordmark, light and dark palettes, active row, sticky header, badges, avatar, spacing, chips, dialogs and shadows. Use “Doorstep Worker” under the logo. Keep the 270/87px desktop sidebar, lg breakpoint, mobile drawer, 1400px content cap, 18px cards and gold #FFC107 buttons with dark text. Use bright_worker_theme_mode only for the theme preference. Preserve keyboard focus, reduced motion and sign-out confirmation. No administrative charts or global search.

Set Vite base and router basename consistently for /worker/. Run on an available local port distinct from Admin. Support deep links. Implement /worker/login and a protected shell with Today, Nearby offers, My schedule, History, Payment reports, Notifications and Profile. Job details open at /worker/jobs/:id with back navigation. Header search covers my permitted records only. Show a clear demo banner and a synthetic worker sign-in. Live mode must fail closed when the session or API is unavailable. Keep the demo entry out of live builds.

Render the shell at desktop and phone widths in both themes. Compare it to the running Admin if available. Report which components were reused and any differences. Continue to prompt 2 when running the starter.
```

## 2 · Build Today's work and shared offers

```text
Continue inside D:\Bright car\Worker only. Follow Worker-Research.md for proximity, eligibility and expiry. Implement a typed WorkerService boundary, scoped query keys and deterministic synthetic fixtures with an injectable clock. Use a clearly marked memory-only demo service and a separate HTTP adapter selected explicitly by configuration. Never use the Admin mock store, customer fixtures from Admin, localStorage for jobs or a workerId supplied by the UI for live authorization.

Create separate response types for WorkerOffer, ActiveVisit, HistorySummary, PaymentReport and WorkerProfile. Only provide the minimum fields allowed at each stage. Before acceptance, show an opaque offer ID, package, vehicle category, locality, date and time IST, duration, parking, water and power states, serverNow and expiresAt. Hide customer name, phone, exact location, coordinates, vehicle plate, photos, free text and other workers' identities. Keep these out of the network response, notifications, search, tooltips and DOM.

Today should resume the active job first, otherwise display the most urgent offer, next visit or a helpful empty state. Show an incoming-offer badge even during an active visit. Use a wide main card and a narrower time-ordered agenda on desktop. Stack on phones, with compact counts below the action. Keep the active wash visible across midnight. Filter the calendar by day and week. Show shifts, approved leave and service areas as read-only. Include explicit loading, empty, offline, error, retry and stale-session states.

Show “Offered to other workers too” and a countdown based on server time. Use 48px Accept wash and Decline buttons. Require a short reason for decline. A decline removes only this worker's invitation. Other eligible recipients can still accept. No offer creates a personal reservation until it wins. Keep one booking per card.

While accepting, show “Checking availability…” and block double taps. Never reveal contact details or mark success before confirmation. The winner gets a confirmed visit. On 409 ALREADY_CLAIMED show “Another worker accepted this wash”, clear the card, refresh offers and leave the worker's decline count unchanged. Handle EXPIRED, WITHDRAWN, NO_LONGER_ELIGIBLE, SLOT_CONFLICT and cancelled jobs with specific recovery messages. Recheck on focus, network recovery and after actions. When visible refresh every 15 seconds, pause in background. Reconcile uncertain writes using the original request key before any retry. Never queue offline claims.

Seed one Inside + Out sedan offer in Radhanpur Road at 2 PM IST, a non-overlapping confirmed visit and redacted history. Supply reproducible demo scenarios for winning, losing to a colleague, declining, expiry and no eligible work. A development-only fixture harness may simulate the other recipient. Do not expose staff switching in production. Verify each scenario through the UI and service tests.
```

## 3 · Complete a wash and report money

```text
Continue in D:\Bright car\Worker only. Implement the full accepted-visit flow using the same service adapter and Admin design system. A worker sees only their accepted active visit's protected details. Include customer contact, vehicle, address, landmark, parking notes, water and power flags, package, duration and agreed price. Use tel: and a user-triggered Google Maps directions URL with the encoded destination. Never start tracking or change job state when opening directions.

Show one prominent action per stage. CONFIRMED → Start travel → EN_ROUTE → Start wash → IN_PROGRESS → Finish wash → COMPLETED. Record times through the service. Keep a sticky primary action on phones with safe-area padding and enough space for the last checklist item. Include Report issue and contact dispatch. Disable invalid actions with a reason. Show progress only after a successful response.

Build the checklist from the booking snapshot with stable item IDs. Inside + Out must cover exterior wash, cabin vacuum, mats and dashboard/console. Show a count and progress bar. Save checked items through the service, handle failed saves and block finishing until every required item is saved. Allow a short service note. Do not require OTP, images or payment to finish. Report no access, customer absent, weather, missing utilities or other with an editable note. Keep unresolved blocking issues open for dispatch. Never treat failed service as completed.

After completion, clear private visit data immediately, including open drawers, cached queries, mutation results and back-navigation state. Show a redacted summary with reference, date, package, duration and payment state. Support optional Report cash, Report UPI and Skip for now. Use the agreed amount in integer paise and en-IN INR display. An unpaid completed wash remains reportable by the actual performer through its safe summary. A report creates PENDING_REVIEW once. Only an Admin-confirmed receipt means PAID. Never count this amount as worker earnings or ask for a payment PIN or card data. Show my payment reports with filters and review status.

Finish History, Notifications, Profile and sign-out. Clear sensitive state on cancellation, reassignment, deactivation, sign-out, revoked access and expired session. For expired notification links show a safe unavailable message. Verify all navigation, including page reload and browser back. In demo mode explain that a full reload resets the synthetic scenario.
```

## 4 · Check the demo before handoff

```text
Limit edits to D:\Bright car\Worker. Run the configured typecheck against the application tsconfig, lint, unit tests and production build. Fix failures. Run a browser test at 360x800, 393x852, 768x1024 and 1440x900. Compare desktop and phone screens in light and dark themes against Admin's matching shell, logo, typography, shadows, spacing, badges and navigation. Check drawer focus, keyboard controls, 200% zoom, sticky actions, long place names, an expired offer, slow network, reduced motion and no horizontal overflow. Correct visual problems without hiding content.

Test the following with synthetic data. A decline leaves B eligible. A loses a claim without a decline. A winner can call and open directions. A stale offer never reveals private fields. An incomplete checklist cannot finish. A saved issue reaches the demo service. Completion without payment works. Double submission cannot duplicate completion or payment reports. An old job URL after logout or cancellation shows no customer data. Verify no admin routes, unrelated workers, all-customer search or admin exports exist in the app. Inspect service responses as well as rendered text.

Write Worker/README.md with exact commands, local URL, environment switches, demo scenarios, reset behavior and what still requires a backend. Record screenshots using synthetic data only. List actual checks, failures and fixes. Do not describe a simulated race as a PostgreSQL concurrency test. End the frontend phase here. Do not change Admin, customer files or the backend.
```

## Later · Integrate the three panels

Use the following prompts only for a separate project-wide implementation. They specify proposed endpoints. Adapt them to an existing API if one has since been added. Use a development database and synthetic accounts throughout.

## 5 · Shared booking and dispatch service

```text
Implement the shared backend under D:\Bright car\backend, reusing existing code where present. Read Worker/Worker-Research.md and Bright-Claude-Code.md. The newer group dispatch rules in the Worker brief supersede any single-target logic in the older document and Admin mocks. Preserve user work. Use Python FastAPI, Pydantic, SQLAlchemy 2, psycopg 3, Alembic, PostgreSQL, local test setup and OpenAPI. Keep live credentials outside the repository. No deployment or production migrations.

Model staff sessions, worker profiles, service areas, shifts, leave, price and package snapshots, bookings, dispatch rounds, recipient invitations, reservations, checklists, issues, payment reports, confirmed receipts, customer tracking grants, notifications and audit events. Keep one live round per booking, one invitation per unique round/worker pair and one current assignment per booking. Record the actual performer separately. A booking consumes one unit of demand even when several recipients see it. Invitations never block every recipient's calendar. Before booking or confirming, check feasible coverage of overlapping unassigned work across eligible shifts. Serialize capacity changes consistently across workers who cover multiple zones.

Provide admin endpoints for eligibility preview, broadcast, withdrawal, rebroadcast, reassignment, resolution and confirmation. Provide GET /api/worker/me, /offers, /jobs, /jobs/{id}, /history, /notifications and /payment-reports under the worker prefix. Add POST /api/worker/offers/{invitationId}/accept and /decline. Provide job actions for travel, start, checklist progress, issue creation and editing, finish and optional payment report. Use server-derived identity and per-role response schemas. Protect staff sessions with revocation, HttpOnly SameSite cookies, Secure on HTTPS, CSRF checks and login rate limits. Return private no-store responses. Reject requests from other roles and workers even with a valid object ID.

On acceptance, in one PostgreSQL transaction acquire capacity, booking, active round, invitation and worker locks in a consistent order. Recheck current round, identity, worker eligibility, shift, leave, duration, travel buffer, overlap, database time and overall remaining capacity. Only the first valid claim that commits wins. Add a unique active assignment constraint and a worker time-range exclusion constraint for active reservations including buffer. Save the winner, mark the booking CONFIRMED and close other pending invitations as TAKEN_BY_OTHER. Keep earlier declines. Emit the customer milestone once. Return a safe 409 ALREADY_CLAIMED to losing recipients without naming the winner. Handle repeated requests with scoped idempotency keys and replay-safe responses that recheck current permissions. Never use a browser timestamp to pick the winner.

Apply the same locking discipline to expiry, cancellation, withdrawal, rescheduling, leave and deactivation. Reconcile expired rounds on reads and writes. Never rely on a frontend timer. A single decline leaves other invitations open. Requeue immediately if none remain. Alert Admin if no eligible workers exist. Keep history and reason for each attempt. Reject stale invitations after rebroadcast. Preserve the completed worker's remaining travel buffer. Test these rules on PostgreSQL before connecting the frontends.
```

## 6 · Connect Admin, Worker and the customer

```text
Integrate the approved local project apps with the same API and database. Preserve existing screens and inspect the repo again before choosing paths. Keep separate routes /admin, /worker, /book and private customer tracking. Configure Vite base, router basename and SPA fallback per app. Proxy /api before fallbacks. Do not create competing booking databases or cross-tab storage synchronization.

In Admin/src inspect types/index.ts, services/index.ts, services/mockStore.ts, hooks/useAdminData.ts, utils/eligibility.ts, utils/format.ts, WorkerAssignmentPage, AssignWorkerDialog, BookingDetailDrawer, CalendarPage, CompanySettingsPage, dashboard cards and monthly reports. Replace the hard-wired mock export with explicit mock and HTTP adapters and real session checks. Replace the single activeOffer.workerId assumption with an active round containing a recipient summary. Migrate singleWorkerOfferMode to the agreed group rule. Use real server time in live mode. Keep Simulate Accept, Decline, Expire and worker progress simulations out of live Admin.

Give Admin an eligibility preview with reasons, recipient count, broadcast action, expiry, pending and declined counts, winner, audit history, withdrawal and rebroadcast. Count the booking once across calendar and dashboard. Pending invitations do not reserve worker time. Keep TAKEN_BY_OTHER and system withdrawals separate from DECLINED and TIMED_OUT. Exclude these neutral outcomes and pending invitations from acceptance rate. Count completed value by actual completion date, confirmed receipts by collection date and amounts by collector. Use UTC storage and Asia/Kolkata reporting boundaries.

Connect the Worker HTTP service. In the customer project implement submission, private tracking, cancellation and reschedule requests. If the app is still absent, implement a minimal customer booking and tracking slice in frontend/ following the existing project brief. Preserve existing customer design. Exchange an unguessable tracking grant for a booking-scoped session. Never expose a booking via reference or phone alone. Show Request received during dispatch, Confirmed after acceptance, Worker on the way, Wash in progress, Wash complete and payment status separately. A booking that reopens for reassignment keeps its link. Show only the worker's first name and Bright support. Never expose offers, staff contact details, internal notes or raw audit events to customers.

Refetch on focus and mutation plus every 15 seconds on visible pages. Treat acceptance results as authoritative. Refresh immediately on a stale action and clear private detail caches. A worker report is reviewable, and only Admin can confirm it once. Keep cancellation and new-time requests consistent across panels. Document environment setup, proxy rules, migration commands and local URLs. Keep demonstration mode explicit, with no fallback to fake data on API failure.
```

## 7 · Prove the integration

```text
Use real PostgreSQL transactions, synthetic fixtures and isolated browser sessions for a customer, a dispatcher and workers A, B and C. Run the following cases and fix failures. Include observed results and reproducible commands. Do not use mock assertions as evidence for live integration.

1. Request a ₹599 sedan Inside + Out wash. Broadcast one round. Verify eligible recipients see the same offer window and no private customer fields, even in responses. Verify off-shift, unmapped, inactive, on-leave and overlapping workers cannot claim it.
2. A declines. B and C submit valid claims concurrently. Exactly one wins, one receives a neutral conflict. Assert one reservation, one confirmed milestone, preserved A decline, no second assignment, and no private details in the losing response. Repeat under concurrency. Verify idempotent replay and a worker racing to accept two overlapping washes.
3. Race claim against withdrawal, expiry, cancellation and worker deactivation. Reject stale offers after a new round. Verify all-declined, no-recipient, expired and lost-connectivity flows. Test reassignment before travel, removal of the prior worker's access, and no schedule change while a reschedule request is pending.
4. Start travel and washing. Verify customer progress and Admin updates. Report missing water. Resolve through Admin. Reject incomplete checklist submission. Finish once, then attempt duplicate completion. Ensure the old worker detail URL no longer returns private data. Verify the job can finish with payment still UNPAID.
5. Report cash or UPI once. Confirm a ₹599 collection dated tomorrow. Expect ₹599 service value and ₹0 receipts today, ₹599 receipts tomorrow, and no duplicate revenue. Check reports exclude TAKEN_BY_OTHER from declines. Verify role restrictions on exports, receipt confirmation and another worker's job.
6. Reload all panels, retry with a second device or browser context, test deep links and verify shared persistence. Run typecheck, lint, builds, backend tests and responsive browser checks. Report any unverified checks explicitly. Never deploy or message real customers.
```
