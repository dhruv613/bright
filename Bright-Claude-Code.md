# Bright Doorstep Car Wash | Claude Code build brief

Build and verify a working, mobile-first booking and dispatch demo for Bright in Mehsana, Gujarat. Use this file as the implementation prompt. Explain your plan, progress, and handoff to Dev in simple Hinglish. Use clear English for code and initial UI copy. Keep translations easy to add. Do the implementation in the current project, preserving unrelated work. Inspect existing instructions and assets first. Give a short plan, then implement, test, and fix issues without waiting for approval of routine choices.

## What a successful demo looks like

In three independent browser sessions, a customer requests an inside-and-out wash at their home, the dispatcher sees it with a phone number and location, a worker declines, another accepts and finishes, and the customer sees each meaningful status. The admin can then show which worker visited, how much was collected and what changed in the daily and monthly reports. Use a shared PostgreSQL database throughout. Reloading or using a second device must preserve state.

## Business identity and content

- Display name **BRIGHT Door Step Car Wash**. Service city **Mehsana, Gujarat**. Phone **+91 91574 90456**. Use `tel:+919157490456`, `https://wa.me/919157490456` and `https://www.instagram.com/bright_car_07/`. These details come from the supplied Instagram profile. Allow the owner to edit them in one place. Never send a message or place a real call during tests.
- Use Bright's black, golden yellow and white identity. Use the original handshake-car logo if a usable file exists. Otherwise typeset BRIGHT with the final HT in gold. Use a compact monochrome version on the video. Reserve gold for details and actions below the hero. Use dark text on gold. Keep social UI, engagement counts and screenshots out of public media.
- Avoid invented ratings, reviews, customer counts, discounts, verified badges, guarantees or before/after claims. Mark unapproved illustrative portfolio items "Sample work". Remove visible plates and personal details from public media.
- Make the site useful on a low-cost Android phone. Compress media, reserve image space, defer below-fold images, use clear labels and keyboard navigation, provide high contrast and 44px tap targets. Include loading, empty, error, offline/retry and saved states. Keep errors visible.

## Landing page art direction and motion | high priority

Match the composition, transitions, scroll response and reverse motion of [Spyker Cars](https://spykercars.com/) as closely as possible on the customer home route `/`. Use Bright's identity, copy and actions. Inspect the live site and, when supplied in the project, the walkthrough `20261222-0355-55.4355330.mp4`. The walkthrough is the visual baseline if the site changes. Exclude the browser frame and Windows taskbar when comparing. Treat the times below as places to inspect in the recording. Visitors control the pace through scroll position. Never replay the walkthrough as the page or run a 20-second timed tour.

### First screen and film

- Start on white with a small centered black Bright mark, then transition to black and reveal the header, masked headline, button and moving footage. Aim for a brief 0.6–1.0 second introduction on first entry. Let input skip it immediately. Never stall on downloads, replay it on history return, or obscure deep links. Use a usable poster from first paint.
- Full-width, square-cornered, 100svh hero in normal flow. Overlay a transparent header with a fine two-stroke menu on the left, small centered wordmark and outline tracking icon on the right. Use around 4.5vw horizontal inset and a 42px vertical centerline at 1250×712. Include an accessible menu, a named Track booking link and a discreet pause/resume control. Hide the header on sustained downward movement, bring it back promptly on upward motion, focus or menu open. Switch its contrast over white and black regions.
- Keep the hero sparse. Center a small, widely tracked uppercase "MEHSANA · GUJARAT" over a two-line condensed uppercase H1 reading "DOORSTEP CAR WASH" / "INSIDE AND OUT". Use a narrow face such as Barlow Condensed Medium, approximately 48px at 1250px width, tight line height and white type. At 1250×712 aim for the eyebrow around y=264, headline y=289–375 and one slim white rectangular "BOOK A WASH" button around y=410, width about 290px, with a 44px minimum hit area. Route to `/book`. Put "See our work" in the menu. No extra hero cards, side panels, floating badges or heavy gradients.
- The reference plays an independent muted loop of about 25 seconds at 1920×1080. Prefer the exact clean source supplied for reuse as `frontend/public/media/hero.mp4` or an approved stable media URL. Serve an optimized version with fast start, poster and optional mobile source. Use a cover-fitted, muted, inline, autoplaying, looping video with a subtle contrast scrim. Keep the center legible through bright cuts. Pause when offscreen or the tab is hidden and respect a manual pause on return. Scrolling must never change video.currentTime. No embedded webpage, temporary blob URL, third-party player chrome or hotlink to a live site's stream.
- Until Dev supplies the clean source, use the bundled posters as directed under Media handoff. Report what actually plays and what file is missing. Never label the fallback as the original film.

### Scroll choreography

Treat the following numbers as initial tuning values from observation. Adjust them after comparing rendered frames. Use native document scroll, continuous progress and reversible transforms. Avoid full-page snapping, forced wheel steps and artificial waits.

1. **Intro through hero, recording 1.7–5.0s.** Reveal each heading line from below inside an overflow-hidden wrapper. Move from yPercent 105 to 0 with a slight left-to-right character stagger, then the next line and button. Let the background keep playing when the user stops moving.
2. **Hero exits into white, 5.0–6.7s.** Place the video and scrim in an inner frame, with a white, untransformed section as the trigger. Scroll the entire hero upward naturally. From "top top" to "bottom top", interpolate the frame from scale 1 to 0.875 around its center. At 455px scroll in a 1250×712 viewport aim for scale 0.92, roughly 49px of white on either side and the lower edge near y=228. Let the title and button travel out a little faster and fade. Reverse the same path back to edge-to-edge at the top. No pinning or rounded corners.
3. **White detail spread, around 6.7s.** Leave generous white space, approximately 32–36vh from the departing hero to the section label. Left align a small label, "Aapki car, hamari zimmedari." and a short service introduction at x=11vw. Stagger three captioned detail photos. Start a slim portrait at x=59vw, width 22vw about 80px below the heading. Follow with an exterior detail at x=11vw, width 30vw about 42vh lower, then an interior detail at x=51vw, width 38vw lower again. Reveal each from an inset crop to full bounds while its inner image settles from scale 1.1 to 1. Let the caption rise and fade in a beat later. Keep asymmetric space between images and avoid a uniform card grid here.
4. **Black film section, around 8.3s.** Expand a black inset panel to the viewport edges. Reveal a centered two-line condensed heading through line masks with a small left-to-right stagger, then a full-width poster. If a process film exists, open it from a centered play button in an accessible, closable player. Otherwise offer "How it works" leading to the three actual booking steps. Never show a dead play icon.
5. **Services and portfolio, 9–12s.** Adapt the boutique strip to a horizontal service selector with clear prices and package links. Provide arrows and touch swiping without trapping vertical scroll. Follow with three aligned, stagger-revealed portfolio images and a wide car-interior image behind a short invite to book. Integrate the FAQs in the following white region.
6. **Floating gallery and reverse scroll, 16.7–18.3s in the return pass.** Position this section before the footer. Surround centered copy and a booking link with a main landscape photo about 42vw wide and 2–4 smaller, softer side images about 16vw wide at different heights. Give each image a different vertical travel distance, for example 4, 9 and 15vh over the section's passage through the viewport. As the center image rises away the copy becomes clear. On upward scroll the images glide back through the identical positions. Keep the central action readable and clickable at every overlap.
7. **Footer, 13.3–15s.** Settle onto white with a Bright mark or car line drawing on the left, stacked large navigation in the center and contact, social and discreet staff links on the right. Include the business phone and city in the final strip. No infinite scroll.

### Mobile design | 393 × 852 reference

Use the supplied mobile recording `20261222-0359-37.9746331.mp4` if present. It shows an iPhone 16 emulation at 393 × 852, surrounded by desktop developer tools. Compare the phone viewport alone. These mobile directions take precedence over the desktop spacing and line breaks. See `Bright-Mobile.png` in the project root for the intended Bright design. The three views are a layout reference only. Build real text, links, radio controls and live amounts. Never display the board, its labels, a device frame, a simulated cursor or either walkthrough in the app. All mobile timestamps below refer to the 25.45 second walkthrough, not a timer to run.

1. **Opening, 0–5.0s.** At 393px wide use one full screen, edge to edge. After the white brand intro, place a fine two-line menu, centered compact white BRIGHT mark and an outlined calendar/check tracking control on the same transparent header. Respect the safe area. Center the header icons about 32px from each edge and 43px from the top. The compact location line sits near 37% of the viewport height. Wrap the title into exactly three centered lines at this size, “DOORSTEP” / “CAR WASH” / “INSIDE + OUT”. Use a tall condensed face around 48–51px with 46–48px leading. Leave about 32px before the white square-cornered booking action spanning the viewport minus 24px on each side. Keep it at least 44px tall. Use a natural condensed font and adjust for text zoom and short phones. No persistent overlay on top of this first CTA.
2. **First swipe, 5.5–6.8s.** The entire hero travels up with the document. Dismiss the header on downward motion. At first keep the media edge to edge. As the bottom moves from roughly 65% to 30% of the screen, bring in white side gutters from 0 to 16px. Use the same progress in reverse. Center the next eyebrow approximately 76–84px below the moving image. Lift the heading through a line mask and reveal the intro line by line with a subtle fading lower edge. Let the first photo enter from the bottom of the viewport.
3. **Detail stack, 6.8–10.9s.** Center the small label, condensed heading and short paragraph. Use one column of equal-width 3:4 photos, 361 × 481px at 393px with 16px side margins, sharp corners and no shadows. Start with the foam wash, then cabin and exterior finish. Captions are left aligned with a 12–16px top gap. Leave about 56–72px between groups. Show a short “Sample work” label on these generated examples. Use calm reveals while keeping each caption beside its photo in reading order.
4. **Dark section, 10.9–13.0s.** Expand from a small inset to black edge to edge. The two-line heading rises into view above one small supporting line. Use a tall poster and a white rectangular central control. Only show a play triangle if a separate playable process film actually exists. The hero loop is independent.
5. **Packages and swipe gallery, 13.0–17.5s.** Place a centered white package panel over a desaturated photo within the page margins. Follow it with concise centered copy and a black button. For the gallery use a left-aligned heading and a horizontal row of roughly 80vw photos separated by 16px, leaving part of the next item visible. Use horizontal proximity snapping inside the row only, next/previous buttons and free vertical page scrolling. Adapt the compact list below into expandable FAQ rows.
6. **Ending, 18.3–25.4s.** A full-width cabin image carries left-aligned white booking copy. Below it use a white gallery with a center photo growing from roughly 46vw to 76vw, low-opacity side crops drifting more slowly and a centered invitation. End with large left-aligned links in a single column, small contact and social links with a fine rule, and the brand mark centered near the bottom. Keep interactive text on a clear background. Show a compact booking action after the hero only when scrolling up or pausing outside an existing CTA. Hide it before the footer and when a menu, keyboard or dialog is open. No obstruction of photos, captions or controls.
7. **Booking extension designed for Bright.** The recording covers a landing page. Carry the visual language into the five booking steps using a compact white header, back control, location and high-contrast type. Group the steps as coverage, vehicle and package, date and time, visit details, then review. On step two use a 172px dark cabin banner, condensed title, segmented vehicle radios, three package rows with duration, inclusions and right-aligned prices, and a black “Choose a time” action with the current total. Show “Demo prices” and “Pay after the wash by cash or UPI.” Match the sample ₹599 only when Sedan and Inside + out are selected at the demo rates. Load all prices from the backend. No motion effects on forms. Allow text wrapping and do not clip controls at 320px or 200% text size.

### Media handoff

- Temporary AI illustrations already supplied in `frontend/public/media/` are `exterior.webp` (wet teal compact SUV, mobile hero poster and exterior finish), `foam.webp` (white hatchback during a rinse) and `interior.webp` (right-hand-drive cabin with yellow microfiber towel). Use the same paths in the repo. Vite serves them under `/media/`. Use object-fit cover, reserve intrinsic dimensions and load the first poster eagerly. Keep the photos swappable through one media configuration. The wide `public/hero.webp` is the optional desktop poster. Do not make it a duplicate public route.
- Dev will supply the clean hero video separately. Look for `frontend/public/media/hero.mp4` and optional portrait `frontend/public/media/hero-mobile.mp4`. Select just one appropriate source, falling back to the main film on phones. Use a build-time asset check or manifest to avoid requesting nonexistent media. Keep the poster visible until the first frame plays. On a rejected autoplay attempt, error, offline connection or missing file, preserve the whole design and usable booking button on the poster. Do not show a pause control for a still image. When the clip arrives, keep its natural duration and replace only the media. Never stretch it to match the recording. Recheck contrast and cropping on both breakpoints.
- Before handoff, capture 393 × 852, 320 × 640 and 430 × 932 layouts plus the desktop view. Compare the opening, halfway-shrunk hero, centered heading, 3:4 detail stack, film, partially visible next slide, footer and booking step two to the board and recordings if available. Verify title wrapping, rapid touch reversals, browser bar changes, keyboard focus, no blank area without video, and correct prices after changing vehicle. Report static mockups separately from tested live screens.

### React implementation and acceptance checks

- Use [GSAP ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) with [React useGSAP](https://gsap.com/resources/React/) scoped to the landing root. Animate inner elements with stable outer triggers. Start with linear progress and scrub around 0.4 seconds for the shrinking frame and depth layers. Map section reveals to local scroll progress from roughly "top 88%" to "top 48%". Keep the initial intro separate. Use transforms, opacity and simple clipping. Do not set React state on each frame. Preserve one accessible text label for split headings.
- Refresh trigger measurements after fonts, media dimensions and layout breakpoints settle. Revert local triggers and remove listeners on unmount. Test React Strict Mode and browser back navigation. No global scroll smoothing on booking, tracking, admin or worker pages. Preserve keyboard scroll, native touch and focus. Close overlays with Escape and restore focus.
- On phones follow the mobile design section above. Under reduced motion or data saving, skip the intro, show the poster, make all copy immediately readable and disable parallax and autoplay. Provide an intentional static layout if the animation bundle fails.
- Capture desktop 1250×712 and mobile 390×844 screenshots and a short downward then upward scroll recording. Compare hero start, 64% hero exit, staggered white photos, black title mid-reveal, floating gallery and footer to the reference. Test a fast fling and direction reversal halfway through each transition. Confirm no page jumps, blank masks, trapped input, horizontal overflow or duplicated triggers. Confirm the movie advances while stationary, scroll-up restores the layout without rewinding playback, and booking and tracking links still work. Explicitly report untested checks and missing media.

## Customer experience

1. Build `/` as portfolio and booking entry. Include a location label, services with inclusions, prices and duration by vehicle size, a gallery with service captions, three-step explanation, FAQs about parking, utilities, cancellations and payment, a contact footer and a sticky mobile booking action. Include “Track booking”. Keep staff sign-in discreet.
2. On `/book`, check city and configured service area first, before collecting private details. Use a clearly labeled Mehsana demo area until the owner supplies a coverage list. Do not invent approved PIN codes. Outside coverage, explain the limitation and offer a contact link.
3. Let users choose hatchback, sedan or SUV/MUV and a package. Preselect the clicked service. Show the actual inclusions, estimated time, itemized fee and total before collecting contact details. A combined wash must include both exterior and interior work. Preserve selections when moving back.
4. Show available dates and times in Asia/Kolkata, with dates and AM/PM labels. Avoid past or unavailable times. Ask for name, valid Indian mobile, vehicle model, house/society, locality, PIN, optional landmark, parking instructions and optional notes. Ask about permission to wash at the parking spot and whether water and power are available. Flag uncertain access for admin follow-up. Avoid promises about equipment until confirmed. Offer opt-in GPS with manual entry on denial. Never require location permission.
5. Show a review page with edit links, pricing and payment terms, requested time and a brief data-use notice. Submit once using an idempotency key. Show a reference, requested time, total and tracking link. Use “Request received” until accepted. Provide a private tracking page, status timeline, contact support, cancellation with confirmation and a reschedule request. An approved new time must go through availability and assignment again. A pending change leaves the original visit intact.
6. Keep guest booking friction low. Issue an unguessable tracking secret and store only its digest. Prefer a link with a URL fragment exchanged for a scoped HttpOnly session, then remove the fragment. Let the customer copy the link securely. A public reference or phone number alone must never expose a booking. Show only worker first name and the business support contact to customers. No real SMS or WhatsApp automation in the initial demo.

### Editable sample catalogue

All amounts, inclusions, opening hours, zones, response windows and durations below are **demo assumptions**. Put prices and rules in editable configuration or database records and show a clear demo notice. Never attribute these prices to Bright. INR totals below include all demo fees.

| Service | Hatchback | Sedan | SUV/MUV | Visit | Included |
| --- | ---: | ---: | ---: | ---: | --- |
| Exterior wash | ₹299 | ₹349 | ₹399 | 40 min | Body wash, wheels, glass, drying |
| Inside + out | ₹549 | ₹599 | ₹699 | 60 min | Exterior wash, cabin vacuum, mats and dashboard wipe |
| Deep clean | ₹999 | ₹1,199 | ₹1,399 | 120 min | Inside + out, detailed seats, boot and trim cleaning |

Use 08:00–18:00 IST, 30-minute start increments, 60 minutes of advance notice, 14 days of availability and a 20-minute travel buffer. Keep the entire service plus buffer inside the shift. Store the agreed price in paise and take a snapshot of the package, inclusions and duration when the request is made. Recompute on the server. If the quote changes before submission, show the revised amount and request confirmation.

## Dispatch and worker experience

Start with **one admin-selected worker per offer**. This is a configurable demo decision. Keep the booking separate from each assignment attempt. An offer is an invitation to a worker, a booking is the customer's request.

| Action | Booking after action | Required behaviour |
| --- | --- | --- |
| Submit | REQUESTED | Show in the unassigned queue. No guarantee of a slot. |
| Admin offers to one eligible worker | OFFERED | Hold the worker's time. Show offer, approximate locality and countdown to this worker. |
| Decline, withdrawal or expiration | REQUESTED | Record the outcome on the offer, release its hold, flag for reassignment and keep the customer request open. |
| Accept current valid offer | CONFIRMED | Save the assigned worker and reveal visit details only to them and admin. |
| Worker starts travel | EN_ROUTE | Update customer status and record the server time. |
| Worker starts cleaning | IN_PROGRESS | Record actual start and expose the package checklist. |
| Finish checklist and submit | COMPLETED | Record finish, duration, worker and any service notes. Track payment separately. |
| Valid cancellation | CANCELLED | Close active offers, release future capacity, preserve actor, reason and history. |

- On `/worker`, show incoming requests, today's visits, upcoming visits and the worker's own history. A card includes service, vehicle, approximate area, time, duration, utility flags and permitted requirements. Withhold phone, exact address, GPS, free-text notes and identifiable photos until acceptance. Check this in API responses. Remove access on withdrawal, reassignment, cancellation or completion. Avoid caching details on shared phones.
- Provide large Accept and Decline actions. Require a short decline reason such as scheduling conflict or travel distance. No response within 10 minutes expires the offer. Use database time, enforce expiry at the action endpoint and reconcile expired holds on queue/availability reads and before writes. Avoid depending on a background timer running in a serverless function. Alert admin when no worker is available. Offer a new time and obtain customer agreement before changing it.
- After acceptance show Call customer and Open directions. Use `https://www.google.com/maps/dir/?api=1&destination=<URL-encoded coordinates or address>` on user action. Provide an editable issue report for no access, customer absent, poor weather or missing utilities. Escalate to admin. Do not silently mark an unsuccessful visit complete.
- Allow customer cancellation before travel. Later changes require admin handling with a reason. Admin can reassign a confirmed visit before travel with an audit reason. Revoke the first worker's access, release the old reservation and reopen dispatch atomically. Never overwrite attempt history. Terminal jobs cannot be restarted by a stale action.
- Use active workers, shifts, leave, service area, duration, existing commitments and buffer to compute capacity. Recheck when creating, offering, accepting and rescheduling. Limit pending requests to available capacity in the same time window, including overlapping durations. Under a per-zone/day transaction lock for this single-city demo, test a feasible allocation of unassigned requests across shifts without publishing that tentative allocation. If the final slot is taken, return HTTP 409 with alternatives. Surface any shortage caused by subsequent worker leave to admin.
- Protect assignments in PostgreSQL. Lock the booking and relevant offer rows in a consistent order within a transaction. Enforce one live offer/assignment per booking and prevent overlapping worker reservations with a partial GiST exclusion constraint on worker ID and a half-open `tstzrange` including travel time, using `btree_gist` or an equivalent transactional solution. Keep the reservation through the buffer for a completed visit. Reject stale, duplicate or conflicting actions with a useful message. A client countdown or disabled button alone is insufficient.

## Admin operations

Build `/admin` with Today, Bookings, Workers, Reports and Settings. Prefer readable tables on desktop and actionable cards on mobile.

Use [Spike Admin – Dashboard 1](https://spike-nextjs-pro-main.vercel.app/) as the visual reference for `/admin` only. Keep the customer and worker layouts independent.

- On desktop, place a white sidebar and a separate white top bar on a pale gray canvas. Use about 20px outer margins, 24px gaps, rounded cards and subtle shadows. Use Bright's wordmark, outline icons, a pale gold active row with dark text, and an admin profile with sign-out at the bottom. Put booking search in the top bar.
- On Today, keep bookings that need action visible before the charts. Adapt Spike's bar chart to show the last seven days of confirmed collections in ₹ with a cash/UPI breakdown. Use the ring chart for today's bookings by status. Provide labeled counts and let admins open the matching filtered records. Omit the template's sample sales, products and promotional widgets.
- On phones, move navigation into a menu drawer, stack cards in one column and keep the next dispatch action visible on each booking card. Check at 360px for horizontal overflow.

- Today highlights unassigned, unanswered and expired offers, upcoming visits, work in progress, completed work, outstanding payments and reported issues. Show a next action for each exception.
- Bookings supports date range, status, service, locality, worker, payment and search by reference, customer or normalized phone. Show customer phone, name, precise location, optional map link, car, selected package, access requirements, requested time, assigned worker, payment and an event timeline. Distinguish who was offered, who accepted and who actually performed each job. Include manual booking for phone enquiries, assignment, reassignment, cancellation and rescheduling through the same business rules.
- Workers supports add, edit, deactivate, shifts and time off. Deactivation invalidates sessions and flags future jobs for reassignment without deleting history. Display availability and why an unavailable worker cannot be selected. Settings permits price and service configuration with validation.
- Payment default is cash or UPI after service. Admin records collection once, with amount, method, collector and timestamp. A worker can report payment for review. Only admin confirmation counts towards collections. Prevent duplicate confirmation, log corrections, and keep “work completed” independent of “paid”. No live payment gateway or payment credentials.

### Reports that reconcile

Use Asia/Kolkata date boundaries with inclusive starts and exclusive ends, UTC storage and clear denominators. Provide day and month pickers, worker filters, totals, row drill-down and admin-only CSV exports without unnecessary customer details. Protect exported user-entered cells against spreadsheet formula injection.

| View | Count or amount | Basis |
| --- | --- | --- |
| Daily operations | New requests, scheduled visits, open jobs, cancellations, completed jobs | Label each by created time, scheduled time, current status, cancellation time or completion time respectively. Keep historical schedule changes in events. |
| Daily money | Completed service value, cash received, UPI received, outstanding | Sum booked totals by completion date, confirmed receipts by collection date, and unpaid balances on completed jobs as of period end. Show outstanding separately. |
| Monthly worker | Offered, accepted, declined, timed out, withdrawn | Count distinct attempts by sent date and final outcome. Include pending separately. Acceptance = accepted / (accepted + declined + timed out). Exclude withdrawn and pending. Show a dash for zero denominator. |
| Monthly delivery | Jobs finished, minutes per wash, completed value, payment collected | Attribute completions to the actual performing worker by finish date. Average finish minus actual start for valid completed jobs. Attribute receipts to the recorded collector by receipt date. |

A worker declining and another completing a ₹599 job creates two attempt records and exactly one ₹599 completed service. If paid tomorrow, today's collections for that job are ₹0 and tomorrow's are ₹599. Test this with fixtures. Keep the admin and worker views consistent. Do not infer wages or commissions from service value.

## Implementation contract

- One repository with `frontend/` for Vite, React and strict TypeScript compiled to JavaScript, `backend/` for Python FastAPI, Pydantic, SQLAlchemy 2, psycopg 3 and Alembic. Use a supported Python version, compatible stable packages and lockfiles. Use React Router and TanStack Query or equivalent. Use real forms and API calls. UI state, cached results or localStorage must never be the booking database.
- Use Neon PostgreSQL. Runtime `DATABASE_URL` uses the TLS-enabled pooled connection. Run Alembic via `DATABASE_URL_UNPOOLED` on a separate dev/preview database branch before serving traffic. Avoid large per-instance pools, for example use SQLAlchemy NullPool with Neon pooling. Do not run schema creation per request. Provide a local PostgreSQL option for tests without Neon access.
- Model staff accounts and sessions, workers, service zones, shifts/leave, packages and vehicle prices, bookings with customer/vehicle/address snapshots, offers, reservations, booking events, issue notes, payment records and tracking grants. Index date, worker, status, reference and normalized phone searches. Keep actor, action, prior/new state and timestamp in append-only audit events without duplicating sensitive fields.
- Keep public, customer-scoped, worker and admin routes under `/api/`. Provide health, availability, submit, track, cancel, change request, sign-in/out, worker offers and job actions, admin booking/worker/price management, dispatch, collection, reports and exports. Generate OpenAPI documentation. Enforce permitted state transitions server-side and return structured validation and conflict errors. Poll visible worker/admin and tracking pages every 15 seconds, refetch on focus and after actions, pause in background and show refresh failures. No continuous GPS tracking.
- Staff login must use a maintained password-hashing library with Argon2id and revocable sessions in HttpOnly, SameSite cookies, Secure on HTTPS. Apply CSRF protection to cookie-based mutations, restrict origins, enforce role and record ownership on every API request, and rate-limit sign-in, submission and tracking attempts in shared storage. Use private no-store responses for personal data. Keep credentials, tokens, customer phone, notes, coordinates and addresses out of logs, analytics, source control and frontend environment variables. No public admin registration, default shared passwords or role-switch bypass. Use synthetic demo records only. Include an owner checklist for consent, data retention, access removal and real customer support before going live.

## Vercel release

Prefer one Vercel project using Vercel Services, currently documented as beta. Verify current support in the target account and CLI first. Start with this root `vercel.json` layout. Define FastAPI routes **with** the /api prefix.

```json
{
  "services": {
    "frontend": { "root": "frontend/" },
    "backend": { "root": "backend/", "entrypoint": "main:app" }
  },
  "rewrites": [
    { "source": "/api/(.*)", "destination": { "service": "backend" } },
    { "source": "/(.*)", "destination": { "service": "frontend" } }
  ]
}
```

Configure the frontend's own SPA fallback for deep links. Confirm /api/health returns JSON, unknown API paths return API errors, static assets work, and /book, /worker, /admin and tracking pages survive hard refresh. Proxy /api locally during development. If Services is unavailable, use separate Vercel projects for Vite and FastAPI with a same-origin frontend /api rewrite to the intended backend deployment before the SPA fallback. Test cookies, CSRF and preview routing in that setup. Keep preview and production data separate.

Supply `.env.example` without secrets, setup instructions for Windows PowerShell, migration, development, lint, build, seed and test commands, deployment steps and a rollback plan. Use a repeatable seed script explicitly restricted to a disposable demo database. Do not expose a public reset endpoint. If authenticated and authorized, deploy a Vercel preview with a Neon demo branch, verify the URL and report it. Do not purchase services, touch production data or launch real bookings. If cloud access is missing, complete local work, give exact remaining steps and mark cloud verification pending. Do not invent a deployment URL or ask for secrets in chat.

## Build sequence and proof

1. Inspect the repo and originals. List assumptions briefly in Hinglish. Set up database migrations, configuration, test data and shared API contracts. Use one admin, three synthetic workers with different shifts, and enough records across two months to verify reports. Protect demo credentials outside the bundle.
2. Deliver a thin working path from guest booking to admin assignment to worker acceptance to completion. Then add the customer portfolio, tracking, reports, payments, exceptional cases and responsive refinements. Every visible action must work.
3. Run Python tests against PostgreSQL, frontend typecheck, lint and production build. Use Playwright or equivalent with isolated customer, admin and worker contexts on desktop and a 360px mobile viewport. Check for overflow and inaccessible controls. Inspect rendered screens and correct defects.
4. Prove the following with executable tests and report the actual results.

- Submit twice with the same key and verify one persisted booking. Attempt a manipulated total, a past start, an out-of-area request and two simultaneous requests for the last slot.
- Worker A sees a limited offer and declines. Worker B accepts. Confirm A cannot access B's job, even by API or stale link. Confirm a stranger cannot track a job using only its reference. Verify all worker accounts are denied admin reports.
- Race accept against withdrawal, expire an unanswered offer, attempt to overlap a worker's buffered slot, and verify one consistent outcome. Check cancellation releases capacity, a reschedule preserves history, and completed work cannot be counted twice.
- Complete the ₹599 case above. Verify next-day collection, month rollover in IST, zero-denominator metrics and CSV totals. Refresh all sessions and demonstrate persistence.
- Verify no private data in public responses, sample portfolio metadata, production bundles or screenshots. Check the deployed preview separately if available.

5. Return a brief Hinglish handoff with implemented features, local startup steps, demo sign-in setup, test outcomes, verified URL if available, known limitations and the following three-minute walkthrough. Use three windows, submit a sedan Inside + out request, offer to A, decline, re-offer to B, accept, open directions without contacting anyone, update work stages, complete the checklist, record a payment and inspect the linked report rows.

## Questions for Bright before real launch

Confirm exact package rates, vehicle categories, travel charges, service areas, business hours, time buffers, utilities, cancellation rules, dispatch preference, worker roster, payment reconciliation and approved portfolio material. Keep these as demo defaults until confirmed. Defer subscriptions, online payments, automatic WhatsApp/SMS, live maps, worker payroll, multi-city routing and customer photo uploads to a later phase unless Dev explicitly changes the scope.

## Reference links

- [Vercel Services and routing](https://vercel.com/docs/services) and [FastAPI runtime](https://vercel.com/docs/frameworks/backend/fastapi)
- [Neon connection pooling](https://neon.com/docs/connect/connection-pooling) and [supported extensions](https://neon.com/docs/extensions/pg-extensions)
- [PostgreSQL scheduling constraints](https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT)
- [Google Maps directions URLs](https://developers.google.com/maps/documentation/urls/get-started)
- [OWASP authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) and [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- Product references for package comparison, vehicle pricing, duration and site access only. [SazUp](https://www.sazup.com/exterior-interior-cleaning/) and [Uncle Car Washer Ahmedabad](https://www.unclecarwasher.com/ahmedabad-car-wash.html). Do not copy their content or treat their offers as Bright's rates.
