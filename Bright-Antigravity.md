# Bright Door Step Car Wash | Antigravity handoff

**Mehsana, Gujarat • Local audit on 22 December 2026**

## Start here

Use the existing local folder `D:\Bright car` in Antigravity. Select Local if prompted. A new worktree based on the initial commit would only contain the README. The Admin source, original brief, Worker documents and media are untracked. Keep them in place.

Paste this into a new conversation for the full implementation.

```text
Continue Bright in this local folder. Read GEMINI.md and Bright-Antigravity.md, then read the complete files listed under Required reading. Inspect the current code and references. Give Dev a short Hinglish plan, then implement the full project in milestone order. Preserve existing work. Use the latest shared dispatch rule. Run the PostgreSQL, browser, visual and deployment-routing checks and fix failures. Keep Bright-Progress.md current after each milestone and deliver Bright-Final-Report.md with actual evidence and remaining gaps. Continue through all three connected panels.
```

If the session ends, use this in the same folder.

```text
Resume Bright from Bright-Antigravity.md and Bright-Progress.md if present. Recheck current files, git status and the last recorded test before continuing at the first incomplete item. Preserve completed work. Give progress in Hinglish and update the report with observed results.
```

## Required reading

1. Read [Bright-Claude-Code.md](Bright-Claude-Code.md) in full. It contains the full product scope, pricing, animations, data model, security, release requirements and acceptance tests. The Downloads copy named Bright-Claude-Code-2.md lacks the six-line Spike Admin section. All other lines matched in the audit. Keep the root document.
2. Read [Worker research](Worker/Worker-Research.md) and [Worker prompts](Worker/Antigravity-Prompts.md). Their shared dispatch decision supersedes the original single-worker rule, including its tests and Admin simulations. Use prompts 1–4 for Worker design and interactions and 5–7 for integration and tests. The frontend-only starter and its stopping point apply to a separate demo task. For this full build, go directly to the shared API and keep moving through integration.
3. Inspect [the mobile board](Bright-Mobile.png), both local walkthroughs below, and `video and photos/SOURCES.md`. Review Admin's existing source, lockfile and theme. Reconcile any newer files before scaffolding. Keep the user's design and changes.

## Evidence at transfer

| Area | Verified locally | Next action |
| --- | --- | --- |
| Source | Local main at 447fcd6 tracks README.md only. No Claude application archive was found in the project or the checked Downloads files. | Check for new exports. If one arrives, compare in isolation and merge useful parts selectively. Otherwise implement the absent pieces here. |
| Admin | React 18, MUI 6, TypeScript and Vite. App and Node tsconfig checks passed with no emit. A separate temporary Vite 6.4.6 build passed. | Retain existing UI. Prove authenticated data and actions against the shared API. |
| Worker | Research and prompt pack only. | Build the operator UI inside Worker, reusing the Admin visual language. |
| Customer and API | No frontend/, backend/, migrations, full-stack tests or Vercel configuration found at transfer. | Implement and verify. No evidence here for the previous chat's 38 backend and 13 browser passes. Recheck worker deactivation as a regression. |
| Tools | Node 26.14.0, npm 11.21.3 and Python 3.12.10 available. psql, Docker and uv were absent from this shell's PATH. | Check for installed tools or an available isolated dev database. Verify current compatibility using official releases and package metadata. Pin working versions and keep lockfiles. |

Reproduce the Admin baseline in PowerShell with existing dependencies. If dependencies are missing, restore from package-lock.json with npm ci first.

```powershell
Set-Location -LiteralPath 'D:\Bright car\Admin'
node .\node_modules\typescript\bin\tsc -p tsconfig.app.json --noEmit --incremental --tsBuildInfoFile "$env:TEMP\BrightApp-$PID.tsbuildinfo"
node .\node_modules\typescript\bin\tsc -p tsconfig.node.json --noEmit --incremental --tsBuildInfoFile "$env:TEMP\BrightNode-$PID.tsbuildinfo"
node .\node_modules\vite\bin\vite.js build --outDir "$env:TEMP\BrightAudit-$PID"
```

## Assets and visual checks

| Asset in this folder | Use |
| --- | --- |
| [Desktop walkthrough](design-references/desktop.mp4) | Spyker desktop reference, about 20.03 seconds. Local Windows source ends in 092621. Use for the brief's 0355 desktop recording. |
| [Mobile walkthrough](design-references/mobile.mp4) | Spyker phone viewport, about 25.43 seconds. Local Windows source ends in 093007. Use for the brief's 0359 mobile recording. |
| Bright-Mobile.png | Three 393 × 852 design views. Rebuild the real text, forms and amounts. |
| video and photos/hero.mp4 and hero.webp | Desktop sample loop, 1920 × 1080, 25 seconds, and poster. |
| video and photos/hero-mobile.mp4 and hero-mobile.webp | Mobile sample loop, 720 × 1280, 25 seconds, and poster. |

Walkthroughs were matched by content, time and duration. Both copies were cropped to the website and muted. They are reference material only. Exclude them, the board and 4K Originals from public assets and deployment uploads. For local comparison, scrub the clips directly or extract frames at the brief's checkpoints using FFmpeg. Compare normalized proportions because the recorded pixel dimensions differ from CSS viewports.

Copy the four optimized hero files into frontend/public/media when implementing the customer site. Load one appropriate video with its poster. Keep the original stock attribution and label illustrative work. Separate exterior.webp, foam.webp and interior.webp were missing. Use suitable approved sample stills or clearly labeled fallbacks in a single media manifest. Avoid broken requests. Never use Spyker frames or a screenshot of the design as website content.

## Implementation milestones

1. **Database and contracts.** Verify dependencies and the current Vercel deployment options. Use FastAPI, Pydantic, SQLAlchemy 2, psycopg 3, Alembic and real PostgreSQL. Add a local disposable database path, env example and guarded synthetic seed with one admin, three workers and two reporting months. Use integer paise, UTC timestamps and Asia/Kolkata reporting. Enforce server quotes, snapshots, availability, shift, leave, travel buffer, idempotency and audited transitions. Implement Argon2id, revocable staff sessions, CSRF, role and ownership checks, rate limits, scoped guest tracking grants and no-store personal responses.
2. **One working booking.** Implement coverage, vehicle/package, date/time, visit details and review at /book. Add private tracking, cancellation and reschedule requests. Connect Admin and Worker to the same /api service. Submit a ₹599 Sedan Inside + out wash, offer to eligible workers, accept, travel, start, finish with saved checklist, and track the status across independent sessions. Confirm state survives reloads.
3. **Live staff workflows.** Preserve the Admin dashboard and forms. Replace the hardwired mock export in Admin/src/services/index.ts, authenticated-by-default state in App.tsx, demo login and fixed date in utils/format.ts. A Vite flag alone cannot do this. Update assignment, eligibility, calendar, settings, history, reports and attention cards together. Remove simulations from live builds. Implement Worker Today, offers, visits, issues, schedule, redacted history, payment reports, notifications and profile. Refresh visible data every 15 seconds and on focus and mutations. Clear sensitive caches after access ends.
4. **Customer experience.** Follow the original brief's full motion and mobile sections. Compare the local walkthroughs and [live reference](https://spykercars.com/). Use native scroll with scoped GSAP ScrollTrigger, reversible hero shrink, masks, staggered images, dark film section, package strip, FAQs, floating gallery and footer. Keep playback independent of scroll. Handle reduced motion, data saving, autoplay failure and browser back. Check the mobile three-line headline and booking step two against the board. Keep staff and booking screens free of scroll effects.
5. **Reporting and release.** Finish daily and monthly drill-downs, worker metrics, confirmed cash/UPI, outstanding balances and protected CSV. Configure matching Vite bases and router basenames for /admin/ and /worker/. Build the two staff apps into separate subpaths of the customer distribution or use equivalent supported routing. Test /api before SPA fallbacks, staff assets, hard reloads, unknown API errors, cookies and CSRF. Follow the original Neon pooled runtime and unpooled migration plan. Verify [Vercel Services](https://vercel.com/docs/services) against the target CLI and account. Prepare preview configuration and rollback instructions. Only deploy a preview with authorization and disposable data. Keep production untouched.

## Shared dispatch and acceptance tests

- Admin broadcasts one active round with one invitation per eligible worker. Nearby means service-area coverage for this demo. Use a configurable ten-minute deadline on database time. Count the booking once for capacity. Pending invitations reserve no individual worker. Only a decline by the last eligible recipient requeues the job immediately. Handle expiry, withdrawal and lack of eligibility explicitly.
- Lock capacity across overlapping zones, then booking, round, invitation and worker consistently. Recheck eligibility, remaining feasible capacity and expiry in the same transaction. Enforce one assignment and a PostgreSQL exclusion constraint on buffered half-open worker ranges. The first valid commit wins. Other pending invitations become TAKEN_BY_OTHER and return a safe 409 ALREADY_CLAIMED. Keep prior declines. Exclude neutral closures, withdrawals and pending responses from acceptance rates.
- Test every acceptance case in the root brief and Worker prompt 7. Use independent customer, admin and A/B/C worker contexts. A declines while B and C race. Assert one reservation and one confirmation. Verify no private details in losing responses, stale URLs or cached pages. Race acceptance against withdrawal, expiry, leave, deactivation and cancellation. Deactivation must revoke sessions and flag affected work without losing history.
- Check duplicate submissions, changed quotes, last-slot races, access denial, travel buffer boundaries, rescheduling and terminal-state retries. Require the saved checklist. Payment reporting is optional. Only Admin can confirm a receipt once. Assert 59,900 paise (₹599) of completed work today, ₹0 collected today and ₹599 collected tomorrow when the receipt is dated tomorrow. Check IST month rollover, zero denominators and CSV reconciliation.
- Run backend tests on PostgreSQL, frontend typechecks, lint, production builds and Playwright tests. Capture 1250×712 desktop and 320×640, 360×800, 390×844, 393×852 and 430×932 mobile layouts plus Worker tablet/desktop sizes. Record downward and upward motion and compare at matched positions. Test a mid-transition reversal, keyboard, text zoom, dark mode where supported, slow network and poster fallback. Use synthetic data only.

## Reporting and resumption

After each milestone, update `Bright-Progress.md` with changed paths, commands, pass/fail counts, open blockers and the next concrete action. Recheck the code on resume. Keep local results distinct from browser, preview and visual verification. Continue independent work if an external dependency is unavailable.

At handoff, write `Bright-Final-Report.md` with the implementation summary, version rationale, Windows setup, demo account provisioning, migrations and seed, actual test results, visual evidence, deployment configuration, verified preview URL if any, pending checks, rollback, owner decisions and the three-minute walkthrough from the original brief. Never include credentials, private tracking links, real customer data or invented pass counts.
