# Bright Door Step Car Wash · Worker panel

**Design and operations brief · Mehsana, Gujarat · 22 December 2026**

The worker should know which wash needs attention, where to go next and what to do when a visit cannot proceed. Keep the same Bright shell as Admin. Put the next action above the fold on a phone. For implementation, use [Antigravity-Prompts.md](Antigravity-Prompts.md).

**Confirmed decisions.** Offer one wash to multiple eligible nearby workers. The first valid acceptance confirmed by the server wins. Require the service checklist. Let the worker optionally report cash or UPI for Admin review. These decisions supersede the single-worker offer described in the earlier project brief.

## What exists today

- The local Admin project contains a Vite + React 18 + TypeScript application. Its assignment page lets an administrator **simulate** acceptance, decline and expiry. The production worker should make those decisions through a worker session.
- In `Admin/src/services/index.ts`, `adminService` is exported directly from `mockStore`. Setting a Vite flag alone cannot switch that export to HTTP. The mock store lives in one page's memory. Two panels running on separate devices cannot share it.
- `Admin/src/App.tsx` starts authenticated for the demo. `Admin/src/utils/format.ts` uses a fixed demo day. Replace these assumptions in live mode. Keep customer data and all admin-only fixtures out of the Worker build.
- At review time the repository contained the customer specification in `Bright-Claude-Code.md`, with no working customer app or shared backend visible at the root. The connections below describe proposed implementation. The visual audit used the theme and components in source. The local browser preview timed out.
- The latest design request takes precedence over the older brief's independent styling direction. Use a separate app with the same visual design. Keep the worker's navigation and permissions specific to the role.

## What other platforms do

These observations come from public product documentation. The Bright column contains design decisions for this project. The vendors' private architectures were outside the review.

| Platform and primary source | Documented workflow | Application to Bright |
| --- | --- | --- |
| Connecteam · [Open shifts](https://help.connecteam.com/en/articles/6441778-how-to-create-open-shifts) | Qualified employees can claim available places in order of acceptance. Their schedule updates when the claim succeeds. | Publish a single available place per wash. Only the winning worker sees a confirmed visit. |
| BookingKoala · [Scheduling settings](https://help.bookingkoala.com/help/setting-up-your-store-options-scheduling-tab) | Administrators can filter open bookings by provider settings and control whether multiple providers can take an unassigned job. | Use service areas and availability to build the recipient list. Avoid exposing an unrestricted marketplace. |
| Zoho FSM · [Field agent confirmation](https://help.zoho.com/portal/en/kb/fsm/field-service-setting/articles/field-agent-appointment-confirmation-process) and [scheduling vs dispatch](https://help.zoho.com/portal/en/kb/fsm/faqs/service-appointments/articles/what-is-the-difference-between-schedule-and-dispatch) | Scheduling and dispatch are distinct. Dispatch can require the assigned agent's response. A declined assignment returns to dispatch. | Keep a permanent booking and one record per offer. The dispatcher sees why an attempt ended. The customer keeps the same tracking link. |
| Fieldd · [Scheduling](https://fieldd.co/scheduling) and [worker app](https://help.fieldd.co/en/articles/5174876-how-do-i-start-jobs-in-the-worker-app) | Automatic allocation is available. Workers open a day in their weekly schedule and update progress from a bottom action bar. The workflow can include quality photos and checkout. | Let Admin start a group offer. Put one large, labeled button within thumb reach. Separate completion from the cash or UPI report. |
| Housecall Pro · [Open work](https://help.housecallpro.com/en/articles/2981393-open-work-section) and [field checklists](https://help.housecallpro.com/en/articles/3971521-how-do-field-techs-use-checklists-on-mobile) | Dispatched staff get a personal work list. Visit actions and the checklist share one job screen. | Resume a wash in progress even if the date has changed. Keep the checklist on that screen and put the next scheduled visit below it. |
| Jobber · [Checklists](https://help.getjobber.com/en/articles/checklists/) and [client hub](https://help.getjobber.com/en/articles/a-guide-for-your-clients-how-to-navigate-client-hub/) | Field staff see required items and completion progress. Customers use a separate portal for appointment and payment information. | Snapshot the booked package. Show progress such as “3 of 4 done”. Publish customer-safe milestones only. |
| Onfleet · [Custom task outcomes](https://support.onfleet.com/hc/en-us/articles/9382652814228-Custom-Task-Completion-Reasons) | Drivers can select a configured reason for a successful or failed task. | Give workers a short issue menu and an editable note. An unresolved access problem stays visible to dispatch and never counts as a wash. |

## Dispatch rules for Bright

**Proposed defaults.** Admin starts a group offer for all eligible workers assigned to the booking's service area. Give them the same 10-minute window, taken from Bright's demo settings. “Nearby” means coverage of the locality. It makes no claim about physical distance. Avoid background GPS. Keep the window configurable and flag jobs approaching their start time.

1. **Check who qualifies.** Use the active area ID, active worker, correct shift, leave and existing reservations. For a 2 PM, 60-minute wash with a 20-minute buffer, the worker must be available through 3:20 PM. A reservation beginning exactly at 3:20 PM fits. Treat empty area assignments as unconfigured unless Admin explicitly selects all areas.
2. **Send one round.** Send a separate invitation per eligible worker. Count one customer request in the calendar. Pending invitations do not block every worker's schedule. If nobody qualifies, show the reason to Admin and keep the request open. Offer another time with customer agreement.
3. **Handle responses independently.** A decline closes just that invitation. If everyone declines or becomes ineligible, return to dispatch immediately. On expiry mark only unanswered, eligible invitations timed out. Use server time. Never silently move the customer's slot.
4. **Resolve competing claims.** In a single transaction, recheck availability and expiry, reserve one worker and close the round. The first valid claim that commits wins. Other pending invitations become TAKEN_BY_OTHER. Return “Another worker accepted this wash” to anyone who tapped too late. No personal details are sent to those workers. An explicit decline remains a decline.
5. **Measure the outcome.** Track time from broadcast to acceptance, rounds without a winner, and overdue requests. Per worker, use accepted ÷ (accepted + declined + timed out). Show a dash for zero denominator. Exclude pending, withdrawn and taken-by-other invitations. Review distribution of wins across workers, since faster connectivity can affect who gets work.

**Admin migration.** The existing `activeOffer.workerId` and `singleWorkerOfferMode` represent a single recipient. A toggle alone cannot implement a group race. Model one live dispatch round per booking and one invitation per recipient. Update the assignment dialog, staff calendar, attention cards, settings, eligibility helper, booking drawer and reports together. Once assigned, keep `assignedWorkerId` distinct from `actualWorkerId` for reporting.

## How all three panels connect

Each panel reads its own view of one booking from the same FastAPI service and PostgreSQL database. A worker's session determines whose work is returned. A guest's private tracking session covers one booking. A public reference alone grants no access.

| Event | Admin sees or does | Worker sees or does | Customer sees |
| --- | --- | --- | --- |
| Customer requests a time | Verify area, utilities and capacity. Queue as REQUESTED. | Nothing | Request received |
| Admin sends a group offer | Show OFFERED, recipient count and shared expiry. | Service, category, area, utility flags, time, duration and countdown | Request received |
| One worker declines | Record the reason. Stay OFFERED while invitations remain. | Only that worker's invitation closes. | Request received |
| Everyone declines, round expires or Admin withdraws it | Preserve outcomes. Requeue as REQUESTED. | Remaining offers close. No visit access. | Request stays open, with no staff rejection history |
| First valid acceptance | Show CONFIRMED and one assigned worker | Only the winner gets address, phone, notes and directions. Others see the offer close. | Confirmed time, worker's first name and Bright support |
| Start travel | Record EN_ROUTE and server time | Open directions or call customer. Start wash on arrival. | Worker on the way |
| Start wash | Record IN_PROGRESS and actual start | Complete the booked tasks and report issues | Wash in progress |
| Access problem | Show an unresolved issue with owner and action | Edit the report, contact dispatch and wait for resolution | Last valid milestone and any approved update |
| Finish | Record COMPLETED once with performer and duration | Contact access ends. Show a redacted receipt summary. | Wash complete and separate payment status |
| Worker reports money | Review method, amount and collector. Confirm once. | UNPAID → PENDING_REVIEW → PAID on admin confirmation | Paid only after confirmation |
| Cancel or reassign | Preserve reason and attempts. Release old capacity and revoke access. | Old job is removed on refresh. Stale requests fail immediately on the server. | Cancelled or awaiting a new assignment |

**Schedule changes.** Before travel a customer can cancel. A requested new time leaves the existing booking intact until approved. An approved change checks capacity again and restarts dispatch. Admin can reassign before travel with a reason. During travel or washing, send changes to Admin for resolution. Never restart a terminal booking.

**Staff management.** Admin creates and deactivates accounts, sets zones, assigns shifts and records leave. The worker sees their own roster and contact for corrections. Availability follows active status, area, leave, shift and reservations including travel. Deactivation revokes sessions and flags affected bookings. Preserve historical work. Keep an in-progress visit visible to dispatch for intervention.

## Visual specification from the local Admin

| Reference under `Admin/src` | Match in Worker |
| --- | --- |
| `theme/palette.ts`, `theme/typography.ts` | Plus Jakarta Sans. Gold #FFC107, button ink #111111, muted gold #FFF6D6, page #F4F7FB, paper #FFFFFF, ink #111C2D, secondary #5A6A85. Dark page #0B1220 and surface #111C2D. |
| `theme/components.ts`, `components/common/AppCard.tsx` | 18px cards and dialogs, 10px buttons and fields, 16px popovers, light card shadow 0 2px 10px rgba(37,83,185,.07). Keep the original status chips, weights and icons. |
| `components/layout/AdminLayout.tsx`, `Sidebar.tsx`, `Header.tsx` | At lg and up use the floating 270px sidebar, collapsing to 87px. Preserve 20px outer offset, 1400px content cap, 24px gaps, 16px header corners and 70px header height. On phones use the drawer, 12px page padding and 62px header. |
| `components/common/BrightLogo.tsx` | Retain the car mark and BRIGHT wordmark. Change the small role label to “Doorstep Worker”. |
| `pages/WorkerAssignmentPage.tsx`, `components/bookings/BookingDetailDrawer.tsx` | Mirror row density, badges, countdown and detail hierarchy. Expose only the worker's permitted actions and fields. |

### Suggested first screen

**Today** shows the worker's shift, area and date in IST. The first card resumes an active visit. If there is no active visit, it shows the most urgent offer or next confirmed wash. Keep an incoming-offer alert visible during active work. Show the rest of today's schedule below, with no repeated rows. On desktop put the schedule at right. On phones stack content and keep the primary job action clear of the device safe area.

**Example offer** · Inside + Out · Sedan · Radhanpur Road · 2:00–3:00 PM IST · 60 min. Parking approved, water available, power needs checking. “Respond in 08:42” sits beside the status. Actions are **Accept wash** and **Decline**. These values illustrate one synthetic state.

**After acceptance** the detail screen adds customer contact and directions. The primary action progresses through **Start travel**, **Start wash**, **Finish wash**. A secondary **Report issue** stays available. Inside + Out includes exterior wash, cabin vacuum, floor mats, and dashboard and console. A later catalogue change cannot alter this visit.

## Success check

A customer requests a ₹599 sedan wash. Worker A declines. B and C accept simultaneously. In this example, B wins and C sees “Already taken”. B follows the checklist and finishes today. B reports a UPI collection for review. Admin confirms it tomorrow with a tomorrow collection date. Expect one dispatch round, three invitations, one decline, one neutral closure, one completed service worth ₹599 today, ₹0 in today's confirmed receipts and ₹599 tomorrow. B receives credit for the work. Only the recorded collector receives collection attribution. This figure is service revenue and says nothing about wages.

**Demo assumptions.** Mehsana, 08:00–18:00 IST, 20-minute travel buffer, 10-minute group offer, 15-second refresh while visible, cash or UPI after service. Keep hours, prices and dispatch settings editable. Confirm operating rules before launch. Photos, completion OTP, payroll, continuous GPS, automated messages and payment gateways are outside this first version.
