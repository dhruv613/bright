import type {
  Booking,
  BookingStatus,
  CompanySettings,
  CustomerSummary,
  DailyReportData,
  MonthlyReportData,
  NotificationItem,
  PaymentMethod,
  ServiceArea,
  VehicleCategory,
  VehicleCategoryKey,
  WashPackage,
  Worker,
  WorkerDeliveryMetrics,
  WorkerOfferMetrics,
} from '@/types';
import { INITIAL_BOOKINGS } from '@/mocks/bookings.mock';
import { INITIAL_COMPANY_SETTINGS } from '@/mocks/company.mock';
import { INITIAL_NOTIFICATIONS } from '@/mocks/notifications.mock';
import {
  INITIAL_SERVICE_AREAS,
  INITIAL_VEHICLE_CATEGORIES,
  INITIAL_WASH_PACKAGES,
} from '@/mocks/services.mock';
import { INITIAL_WORKERS } from '@/mocks/workers.mock';
import { DEMO_TODAY_IST, normalizePhone } from '@/utils/format';
import { checkWorkerEligibility } from '@/utils/eligibility';

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

// Stateful in-memory store for Phase 1 demo mode.
// Replace with FastAPI + PostgreSQL calls in Phase 2.
let bookings: Booking[] = clone(INITIAL_BOOKINGS);
let workers: Worker[] = clone(INITIAL_WORKERS);
let packages: WashPackage[] = clone(INITIAL_WASH_PACKAGES);
let vehicleCategories: VehicleCategory[] = clone(INITIAL_VEHICLE_CATEGORIES);
let serviceAreas: ServiceArea[] = clone(INITIAL_SERVICE_AREAS);
let notifications: NotificationItem[] = clone(INITIAL_NOTIFICATIONS);
let settings: CompanySettings = clone(INITIAL_COMPANY_SETTINGS);

let bookingSeq = 1057;

const pushNotification = (item: Omit<NotificationItem, 'id' | 'timestampIso' | 'read'>) => {
  notifications.unshift({
    ...item,
    id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestampIso: new Date().toISOString(),
    read: false,
  });
};

const reconcileExpiredOffers = () => {
  const nowMs = Date.now();
  bookings = bookings.map((b) => {
    if (b.status !== 'OFFERED' || !b.activeOffer) return b;
    if (new Date(b.activeOffer.expiresAtIso).getTime() > nowMs) return b;

    const expiredWorker = workers.find((w) => w.id === b.activeOffer?.workerId);
    const expiredOfferId = b.activeOffer.id;
    const nowIso = new Date().toISOString();

    pushNotification({
      title: 'Offer expired — returned to queue',
      subtitle: `${b.id} (${b.customerName} · ${b.locality}) timed out with ${expiredWorker?.name ?? 'worker'}.`,
      category: 'DISPATCH',
      bookingId: b.id,
      severity: 'warning',
    });

    return {
      ...b,
      status: 'REQUESTED',
      activeOffer: undefined,
      attempts: b.attempts.map((a) =>
        a.id === expiredOfferId
          ? { ...a, outcome: 'TIMED_OUT', respondedAtIso: nowIso, reason: 'Expired after 10 minutes' }
          : a,
      ),
      events: [
        ...b.events,
        {
          id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestampIso: nowIso,
          actor: 'System',
          action: `Offer expired · ${expiredWorker?.name ?? 'Worker'}`,
          detail: 'Returned to unassigned queue for reassignment',
          tone: 'warning',
        },
      ],
    };
  });
};

export interface CreateBookingInput {
  customerName: string;
  customerPhone: string;
  vehicleModel: string;
  vehicleCategory: VehicleCategoryKey;
  serviceId: string;
  bookingDate: string;
  slotMinutes: number;
  address: string;
  locality: string;
  landmark?: string;
  accessNotes?: string;
  hasParkingPermission: boolean;
  hasWater: boolean;
  hasPower: boolean;
  source?: Booking['source'];
}

export const mockService = {
  async getBookings(): Promise<Booking[]> {
    reconcileExpiredOffers();
    return clone(bookings);
  },

  async getWorkers(): Promise<Worker[]> {
    return clone(workers);
  },

  async getWashPackages(): Promise<WashPackage[]> {
    return clone(packages);
  },

  async getVehicleCategories(): Promise<VehicleCategory[]> {
    return clone(vehicleCategories);
  },

  async getServiceAreas(): Promise<ServiceArea[]> {
    return clone(serviceAreas);
  },

  async getNotifications(): Promise<NotificationItem[]> {
    return clone(notifications);
  },

  async getSettings(): Promise<CompanySettings> {
    return clone(settings);
  },

  async getCustomers(): Promise<CustomerSummary[]> {
    const map = new Map<string, CustomerSummary>();

    for (const b of bookings) {
      const key = normalizePhone(b.customerPhone) || b.customerName.toLowerCase();
      const existing = map.get(key);
      const isCompleted = b.status === 'COMPLETED';
      const isCancelled = b.status === 'CANCELLED';
      const isPaid = b.paymentStatus === 'PAID';

      if (!existing) {
        map.set(key, {
          key,
          name: b.customerName,
          phone: b.customerPhone,
          localities: [b.locality],
          vehicles: [{ model: b.vehicleModel, category: b.vehicleCategory }],
          totalBookings: 1,
          completedBookings: isCompleted ? 1 : 0,
          cancelledBookings: isCancelled ? 1 : 0,
          totalCompletedValue: isCompleted ? b.amountInr : 0,
          totalPaid: isPaid ? b.amountInr : 0,
          outstandingAmount: isCompleted && !isPaid ? b.amountInr : 0,
          lastVisitDate: b.bookingDate,
          bookingIds: [b.id],
        });
      } else {
        existing.totalBookings += 1;
        if (isCompleted) {
          existing.completedBookings += 1;
          existing.totalCompletedValue += b.amountInr;
          if (!isPaid) existing.outstandingAmount += b.amountInr;
        }
        if (isCancelled) existing.cancelledBookings += 1;
        if (isPaid) existing.totalPaid += b.amountInr;
        if (!existing.localities.includes(b.locality)) existing.localities.push(b.locality);
        if (!existing.vehicles.some((v) => v.model === b.vehicleModel)) {
          existing.vehicles.push({ model: b.vehicleModel, category: b.vehicleCategory });
        }
        if (b.bookingDate > existing.lastVisitDate) existing.lastVisitDate = b.bookingDate;
        existing.bookingIds.push(b.id);
      }
    }

    return Array.from(map.values()).sort((a, b) => b.lastVisitDate.localeCompare(a.lastVisitDate));
  },

  async createManualBooking(input: CreateBookingInput): Promise<Booking> {
    const pkg = packages.find((p) => p.id === input.serviceId);
    if (!pkg) throw new Error('Selected wash package was not found.');

    const amountInr = pkg.prices[input.vehicleCategory];
    const nowIso = new Date().toISOString();
    const id = `BRG-${bookingSeq++}`;
    const accessUncertain = !input.hasParkingPermission || !input.hasWater || !input.hasPower;

    const newBooking: Booking = {
      id,
      bookingDate: input.bookingDate,
      slotMinutes: input.slotMinutes,
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      vehicleModel: input.vehicleModel.trim(),
      vehicleCategory: input.vehicleCategory,
      serviceId: pkg.id,
      serviceName: pkg.name,
      serviceInclusions: [...pkg.inclusions],
      durationMinutes: pkg.durationMinutes,
      amountInr,
      pricePaise: amountInr * 100,
      address: input.address.trim(),
      locality: input.locality,
      landmark: input.landmark?.trim(),
      accessNotes: input.accessNotes?.trim(),
      hasParkingPermission: input.hasParkingPermission,
      hasWater: input.hasWater,
      hasPower: input.hasPower,
      accessUncertain,
      status: 'REQUESTED',
      assignedWorkerId: null,
      actualWorkerId: null,
      attempts: [],
      events: [
        {
          id: `ev_${Date.now()}`,
          timestampIso: nowIso,
          actor: 'Admin',
          action: 'Manual booking created',
          detail: `${pkg.name} · ₹${amountInr} demo snapshot${accessUncertain ? ' · Utilities check flagged' : ''}`,
          tone: 'gold',
        },
      ],
      paymentStatus: 'UNPAID',
      createdAtIso: nowIso,
      createdDateIst: DEMO_TODAY_IST,
      source: input.source ?? 'PHONE_MANUAL',
    };

    bookings.unshift(newBooking);
    pushNotification({
      title: `Manual booking ${id} added`,
      subtitle: `${newBooking.customerName} · ${pkg.name} at ${newBooking.locality}. Ready to assign.`,
      category: 'DISPATCH',
      bookingId: id,
      severity: 'info',
    });

    return clone(newBooking);
  },

  async sendWorkerOffer(bookingId: string, workerId: string): Promise<Booking> {
    reconcileExpiredOffers();
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found.');
    const booking = bookings[idx];

    if (booking.status === 'CANCELLED' || booking.status === 'COMPLETED') {
      throw new Error('Cannot send offers for a completed or cancelled booking.');
    }
    if (booking.status === 'OFFERED' && booking.activeOffer) {
      throw new Error('This booking already has an active offer. Wait for response or withdraw it first.');
    }
    if (booking.status === 'EN_ROUTE' || booking.status === 'IN_PROGRESS') {
      throw new Error('Cannot reassign after worker has started travel.');
    }

    const worker = workers.find((w) => w.id === workerId);
    if (!worker) throw new Error('Worker not found.');

    const check = checkWorkerEligibility(worker, booking, bookings, settings.travelBufferMinutes);
    if (!check.eligible) {
      throw new Error(`Cannot offer to ${worker.name}: ${check.reason}`);
    }

    const nowMs = Date.now();
    const sentAtIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + settings.offerExpiryMinutes * 60 * 1000).toISOString();
    const offerId = `att_${booking.id}_${booking.attempts.length + 1}_${nowMs}`;

    const updated: Booking = {
      ...booking,
      status: 'OFFERED',
      activeOffer: { id: offerId, workerId, sentAtIso, expiresAtIso },
      attempts: [
        ...booking.attempts,
        { id: offerId, workerId, sentAtIso, expiresAtIso, outcome: 'PENDING' },
      ],
      events: [
        ...booking.events,
        {
          id: `ev_${nowMs}`,
          timestampIso: sentAtIso,
          actor: 'Admin',
          action: `Offer sent to ${worker.name}`,
          detail: `Single-worker hold · expires in ${settings.offerExpiryMinutes} minutes`,
          tone: 'gold',
        },
      ],
    };

    bookings[idx] = updated;
    return clone(updated);
  },

  async respondToOffer(
    bookingId: string,
    action: 'ACCEPT' | 'DECLINE' | 'EXPIRE' | 'WITHDRAW',
    reason?: string,
  ): Promise<Booking> {
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found.');
    const booking = bookings[idx];
    if (booking.status !== 'OFFERED' || !booking.activeOffer) {
      throw new Error('No active offer exists for this booking.');
    }

    const worker = workers.find((w) => w.id === booking.activeOffer?.workerId);
    const workerName = worker?.name ?? 'Worker';
    const nowIso = new Date().toISOString();
    const offerId = booking.activeOffer.id;

    if (action === 'ACCEPT') {
      const updated: Booking = {
        ...booking,
        status: 'CONFIRMED',
        assignedWorkerId: booking.activeOffer.workerId,
        activeOffer: undefined,
        attempts: booking.attempts.map((a) =>
          a.id === offerId ? { ...a, outcome: 'ACCEPTED', respondedAtIso: nowIso } : a,
        ),
        events: [
          ...booking.events,
          {
            id: `ev_${Date.now()}`,
            timestampIso: nowIso,
            actor: workerName,
            action: 'Offer accepted · Booking confirmed',
            detail: 'Customer phone & directions unlocked for assigned worker',
            tone: 'success',
          },
        ],
      };
      bookings[idx] = updated;
      return clone(updated);
    }

    const outcome =
      action === 'DECLINE' ? 'DECLINED' : action === 'EXPIRE' ? 'TIMED_OUT' : 'WITHDRAWN';
    const label =
      action === 'DECLINE'
        ? `Offer declined · ${workerName}`
        : action === 'EXPIRE'
          ? `Offer expired · ${workerName}`
          : `Offer withdrawn · ${workerName}`;
    const detailText =
      reason?.trim() ||
      (action === 'EXPIRE' ? 'No response within 10 minutes' : 'Returned to assignment queue');

    const updated: Booking = {
      ...booking,
      status: 'REQUESTED',
      activeOffer: undefined,
      attempts: booking.attempts.map((a) =>
        a.id === offerId
          ? { ...a, outcome, respondedAtIso: nowIso, reason: detailText }
          : a,
      ),
      events: [
        ...booking.events,
        {
          id: `ev_${Date.now()}`,
          timestampIso: nowIso,
          actor: action === 'WITHDRAW' ? 'Admin' : action === 'EXPIRE' ? 'System' : workerName,
          action: label,
          detail: detailText,
          tone: 'warning',
        },
      ],
    };

    bookings[idx] = updated;
    pushNotification({
      title: `${booking.id} returned to queue`,
      subtitle: `${label} — ${detailText}`,
      category: 'DISPATCH',
      bookingId: booking.id,
      severity: 'warning',
    });
    return clone(updated);
  },

  async reassignBooking(bookingId: string, newWorkerId: string, reason: string): Promise<Booking> {
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found.');
    const booking = bookings[idx];

    if (!['CONFIRMED', 'OFFERED', 'REQUESTED'].includes(booking.status)) {
      throw new Error('Reassignment is only permitted before worker travel starts.');
    }

    const oldWorker = workers.find((w) => w.id === booking.assignedWorkerId);
    const newWorker = workers.find((w) => w.id === newWorkerId);
    if (!newWorker) throw new Error('Selected worker not found.');

    const check = checkWorkerEligibility(
      newWorker,
      booking,
      bookings.map((b) => (b.id === bookingId ? { ...b, assignedWorkerId: null, activeOffer: undefined } : b)),
      settings.travelBufferMinutes,
    );
    if (!check.eligible) {
      throw new Error(`Cannot assign ${newWorker.name}: ${check.reason}`);
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + settings.offerExpiryMinutes * 60 * 1000).toISOString();
    const offerId = `att_${booking.id}_${booking.attempts.length + 1}_${nowMs}`;

    const updatedAttempts = booking.attempts.map((a) =>
      a.outcome === 'PENDING' ? { ...a, outcome: 'WITHDRAWN' as const, respondedAtIso: nowIso, reason } : a,
    );

    const updated: Booking = {
      ...booking,
      status: 'OFFERED',
      assignedWorkerId: null,
      activeOffer: { id: offerId, workerId: newWorkerId, sentAtIso: nowIso, expiresAtIso },
      attempts: [
        ...updatedAttempts,
        { id: offerId, workerId: newWorkerId, sentAtIso: nowIso, expiresAtIso, outcome: 'PENDING' },
      ],
      events: [
        ...booking.events,
        {
          id: `ev_${nowMs}_1`,
          timestampIso: nowIso,
          actor: 'Admin',
          action: oldWorker
            ? `Reassigned from ${oldWorker.name} to ${newWorker.name}`
            : `Offer sent to ${newWorker.name}`,
          detail: reason || 'Pre-travel dispatch reassignment',
          tone: 'gold',
        },
      ],
    };

    bookings[idx] = updated;
    return clone(updated);
  },

  async advanceBookingStatus(bookingId: string, nextStatus: BookingStatus): Promise<Booking> {
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found.');
    const booking = bookings[idx];
    const nowIso = new Date().toISOString();
    const worker = workers.find((w) => w.id === booking.assignedWorkerId);
    const workerName = worker?.name ?? 'Worker';

    const allowed: Record<BookingStatus, BookingStatus[]> = {
      REQUESTED: [],
      OFFERED: [],
      CONFIRMED: ['EN_ROUTE'],
      EN_ROUTE: ['IN_PROGRESS'],
      IN_PROGRESS: ['COMPLETED'],
      COMPLETED: [],
      CANCELLED: [],
    };
    if (!allowed[booking.status].includes(nextStatus)) {
      throw new Error(`Invalid status transition from ${booking.status} to ${nextStatus}.`);
    }

    const updated: Booking = {
      ...booking,
      status: nextStatus,
      actualWorkerId:
        nextStatus === 'IN_PROGRESS' || nextStatus === 'COMPLETED'
          ? booking.assignedWorkerId
          : booking.actualWorkerId,
      actualStartIso: nextStatus === 'IN_PROGRESS' ? nowIso : booking.actualStartIso,
      completedAtIso: nextStatus === 'COMPLETED' ? nowIso : booking.completedAtIso,
      completedDateIst: nextStatus === 'COMPLETED' ? booking.bookingDate : booking.completedDateIst,
      events: [
        ...booking.events,
        {
          id: `ev_${Date.now()}`,
          timestampIso: nowIso,
          actor: workerName,
          action:
            nextStatus === 'EN_ROUTE'
              ? 'Worker en route to location'
              : nextStatus === 'IN_PROGRESS'
                ? 'Cleaning started'
                : 'Wash completed (payment tracked separately)',
          tone: nextStatus === 'COMPLETED' ? 'success' : 'info',
        },
      ],
    };

    bookings[idx] = updated;
    return clone(updated);
  },

  async rescheduleBooking(
    bookingId: string,
    newDate: string,
    newSlotMinutes: number,
    reason: string,
  ): Promise<Booking> {
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found.');
    const booking = bookings[idx];
    if (['COMPLETED', 'CANCELLED', 'EN_ROUTE', 'IN_PROGRESS'].includes(booking.status)) {
      throw new Error('Cannot reschedule once wash is active, completed, or cancelled.');
    }

    const nowIso = new Date().toISOString();
    const updated: Booking = {
      ...booking,
      bookingDate: newDate,
      slotMinutes: newSlotMinutes,
      status: 'REQUESTED',
      assignedWorkerId: null,
      activeOffer: undefined,
      attempts: booking.attempts.map((a) =>
        a.outcome === 'PENDING'
          ? { ...a, outcome: 'WITHDRAWN', respondedAtIso: nowIso, reason: 'Booking rescheduled' }
          : a,
      ),
      events: [
        ...booking.events,
        {
          id: `ev_${Date.now()}`,
          timestampIso: nowIso,
          actor: 'Admin',
          action: 'Booking rescheduled — reopened for dispatch',
          detail: `Moved to ${newDate} · ${reason || 'Customer requested new time'}`,
          tone: 'gold',
        },
      ],
    };

    bookings[idx] = updated;
    return clone(updated);
  },

  async cancelBooking(bookingId: string, reason: string): Promise<Booking> {
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found.');
    const booking = bookings[idx];
    if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
      throw new Error('Booking is already completed or cancelled.');
    }

    const nowIso = new Date().toISOString();
    const updated: Booking = {
      ...booking,
      status: 'CANCELLED',
      activeOffer: undefined,
      cancelledAtIso: nowIso,
      cancelledDateIst: DEMO_TODAY_IST,
      cancelReason: reason.trim() || 'Cancelled by admin',
      attempts: booking.attempts.map((a) =>
        a.outcome === 'PENDING'
          ? { ...a, outcome: 'WITHDRAWN', respondedAtIso: nowIso, reason: 'Booking cancelled' }
          : a,
      ),
      events: [
        ...booking.events,
        {
          id: `ev_${Date.now()}`,
          timestampIso: nowIso,
          actor: 'Admin',
          action: 'Booking cancelled',
          detail: reason.trim() || 'Capacity released and active offers closed',
          tone: 'error',
        },
      ],
    };

    bookings[idx] = updated;
    return clone(updated);
  },

  async resolveBookingIssue(bookingId: string): Promise<Booking> {
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found.');
    const booking = bookings[idx];
    if (!booking.issueReport) return clone(booking);

    const updated: Booking = {
      ...booking,
      issueReport: { ...booking.issueReport, resolved: true },
      events: [
        ...booking.events,
        {
          id: `ev_${Date.now()}`,
          timestampIso: new Date().toISOString(),
          actor: 'Admin',
          action: 'Escalated issue marked resolved',
          tone: 'success',
        },
      ],
    };
    bookings[idx] = updated;
    return clone(updated);
  },

  async confirmPayment(
    bookingId: string,
    method: PaymentMethod,
    collectorWorkerId: string | null,
    note?: string,
  ): Promise<Booking> {
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new Error('Booking not found.');
    const booking = bookings[idx];

    if (booking.paymentStatus === 'PAID') {
      throw new Error('Duplicate payment blocked: this booking is already confirmed as Paid.');
    }
    if (booking.status === 'CANCELLED') {
      throw new Error('Cannot confirm payment for a cancelled booking.');
    }

    const nowIso = new Date().toISOString();
    const collectorName = workers.find((w) => w.id === collectorWorkerId)?.name ?? 'Admin Desk';

    const updated: Booking = {
      ...booking,
      paymentStatus: 'PAID',
      paymentMethod: method,
      paidAtIso: nowIso,
      paidDateIst: DEMO_TODAY_IST,
      collectorWorkerId,
      paymentNote: note?.trim(),
      events: [
        ...booking.events,
        {
          id: `ev_${Date.now()}`,
          timestampIso: nowIso,
          actor: 'Admin',
          action: `Payment confirmed · ${method} ₹${booking.amountInr}`,
          detail: `Collector: ${collectorName}${note ? ` · ${note.trim()}` : ''}`,
          tone: 'success',
        },
      ],
    };

    bookings[idx] = updated;
    pushNotification({
      title: `Payment confirmed (${method})`,
      subtitle: `${booking.id} · ₹${booking.amountInr} confirmed by Admin (${collectorName}).`,
      category: 'PAYMENT',
      bookingId: booking.id,
      severity: 'success',
    });

    return clone(updated);
  },

  async saveWorker(
    input: Omit<Worker, 'id' | 'leaves' | 'joinedDate'> & { id?: string; email?: string; password?: string },
  ): Promise<Worker> {
    if (input.id) {
      const idx = workers.findIndex((w) => w.id === input.id);
      if (idx === -1) throw new Error('Worker not found.');
      workers[idx] = { ...workers[idx], ...input };
      return clone(workers[idx]);
    }
    const created: Worker = {
      ...input,
      id: `wrk_${Date.now()}`,
      leaves: [],
      joinedDate: DEMO_TODAY_IST,
    };
    workers.push(created);
    return clone(created);
  },

  async approveWorker(workerId: string): Promise<Worker> {
    const idx = workers.findIndex((w) => w.id === workerId);
    if (idx === -1) throw new Error('Worker not found.');
    workers[idx] = { ...workers[idx], active: true, approvalStatus: 'APPROVED' };
    return clone(workers[idx]);
  },

  async rejectWorker(workerId: string): Promise<Worker> {
    const idx = workers.findIndex((w) => w.id === workerId);
    if (idx === -1) throw new Error('Worker not found.');
    workers[idx] = { ...workers[idx], active: false, approvalStatus: 'REJECTED' };
    return clone(workers[idx]);
  },

  async toggleWorkerActive(workerId: string): Promise<{ worker: Worker; flaggedBookings: number }> {
    const idx = workers.findIndex((w) => w.id === workerId);
    if (idx === -1) throw new Error('Worker not found.');
    const nextActive = !workers[idx].active;
    workers[idx] = { ...workers[idx], active: nextActive };

    let flaggedBookings = 0;
    if (!nextActive) {
      bookings = bookings.map((b) => {
        if (
          b.bookingDate >= DEMO_TODAY_IST &&
          (b.assignedWorkerId === workerId || b.activeOffer?.workerId === workerId) &&
          ['OFFERED', 'CONFIRMED'].includes(b.status)
        ) {
          flaggedBookings++;
          return {
            ...b,
            status: 'REQUESTED',
            assignedWorkerId: null,
            activeOffer: undefined,
            events: [
              ...b.events,
              {
                id: `ev_${Date.now()}_${b.id}`,
                timestampIso: new Date().toISOString(),
                actor: 'System',
                action: 'Worker deactivated — returned to queue',
                detail: 'Future job flagged for reassignment without deleting history',
                tone: 'warning',
              },
            ],
          };
        }
        return b;
      });
    }
    return { worker: clone(workers[idx]), flaggedBookings };
  },

  async addWorkerLeave(
    workerId: string,
    leave: { startDate: string; endDate: string; reason: string },
  ): Promise<Worker> {
    const idx = workers.findIndex((w) => w.id === workerId);
    if (idx === -1) throw new Error('Worker not found.');
    workers[idx] = {
      ...workers[idx],
      leaves: [
        ...workers[idx].leaves,
        { id: `lv_${Date.now()}`, ...leave },
      ],
    };
    return clone(workers[idx]);
  },

  async removeWorkerLeave(workerId: string, leaveId: string): Promise<Worker> {
    const idx = workers.findIndex((w) => w.id === workerId);
    if (idx === -1) throw new Error('Worker not found.');
    workers[idx] = {
      ...workers[idx],
      leaves: workers[idx].leaves.filter((l) => l.id !== leaveId),
    };
    return clone(workers[idx]);
  },

  async saveWashPackage(pkg: WashPackage): Promise<WashPackage> {
    const idx = packages.findIndex((p) => p.id === pkg.id);
    if (idx === -1) {
      packages.push(clone(pkg));
    } else {
      packages[idx] = clone(pkg);
    }
    return clone(pkg);
  },

  async saveVehicleCategory(category: VehicleCategory): Promise<VehicleCategory> {
    const idx = vehicleCategories.findIndex((c) => c.key === category.key);
    if (idx === -1) throw new Error('Vehicle category not found.');
    vehicleCategories[idx] = clone(category);
    return clone(category);
  },

  async saveServiceArea(area: ServiceArea): Promise<ServiceArea> {
    const idx = serviceAreas.findIndex((a) => a.id === area.id);
    if (idx === -1) {
      serviceAreas.push(clone(area));
    } else {
      serviceAreas[idx] = clone(area);
    }
    return clone(area);
  },

  async markNotificationRead(id: string): Promise<void> {
    notifications = notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
  },

  async markAllNotificationsRead(): Promise<void> {
    notifications = notifications.map((n) => ({ ...n, read: true }));
  },

  async updateSettings(next: CompanySettings): Promise<CompanySettings> {
    settings = clone(next);
    return clone(settings);
  },

  async getDailyReport(date: string): Promise<DailyReportData> {
    reconcileExpiredOffers();
    const newRequests = bookings.filter((b) => b.createdDateIst === date).length;
    const scheduledBookings = bookings.filter((b) => b.bookingDate === date);
    const openJobs = scheduledBookings.filter((b) =>
      ['REQUESTED', 'OFFERED', 'CONFIRMED', 'EN_ROUTE', 'IN_PROGRESS'].includes(b.status),
    ).length;
    const cancelledBookings = bookings.filter((b) => b.cancelledDateIst === date);
    const completedBookings = bookings.filter(
      (b) => b.status === 'COMPLETED' && b.completedDateIst === date,
    );
    const collectionBookings = bookings.filter(
      (b) => b.paymentStatus === 'PAID' && b.paidDateIst === date,
    );
    const outstandingBookings = bookings.filter(
      (b) =>
        b.status === 'COMPLETED' &&
        (b.completedDateIst ?? b.bookingDate) <= date &&
        (b.paymentStatus !== 'PAID' || (b.paidDateIst ?? '') > date),
    );

    const cashReceived = collectionBookings
      .filter((b) => b.paymentMethod === 'CASH')
      .reduce((sum, b) => sum + b.amountInr, 0);
    const upiReceived = collectionBookings
      .filter((b) => b.paymentMethod === 'UPI')
      .reduce((sum, b) => sum + b.amountInr, 0);

    return {
      date,
      operations: {
        newRequests,
        scheduledVisits: scheduledBookings.length,
        openJobs,
        cancellations: cancelledBookings.length,
        completedJobs: completedBookings.length,
      },
      money: {
        completedServiceValue: completedBookings.reduce((sum, b) => sum + b.amountInr, 0),
        cashReceived,
        upiReceived,
        totalCollected: cashReceived + upiReceived,
        outstandingAsOfEnd: outstandingBookings.reduce((sum, b) => sum + b.amountInr, 0),
      },
      completedBookings: clone(completedBookings),
      collectionBookings: clone(collectionBookings),
      scheduledBookings: clone(scheduledBookings),
      outstandingBookings: clone(outstandingBookings),
      cancelledBookings: clone(cancelledBookings),
    };
  },

  async getMonthlyReport(month: string): Promise<MonthlyReportData> {
    reconcileExpiredOffers();
    const monthBookings = bookings.filter((b) => b.bookingDate.startsWith(month));
    const completedInMonth = bookings.filter(
      (b) => b.status === 'COMPLETED' && (b.completedDateIst ?? b.bookingDate).startsWith(month),
    );
    const cancelledInMonth = bookings.filter(
      (b) => b.status === 'CANCELLED' && (b.cancelledDateIst ?? b.bookingDate).startsWith(month),
    );
    const paidInMonth = bookings.filter(
      (b) => b.paymentStatus === 'PAID' && (b.paidDateIst ?? '').startsWith(month),
    );

    const cashCollected = paidInMonth
      .filter((b) => b.paymentMethod === 'CASH')
      .reduce((sum, b) => sum + b.amountInr, 0);
    const upiCollected = paidInMonth
      .filter((b) => b.paymentMethod === 'UPI')
      .reduce((sum, b) => sum + b.amountInr, 0);
    const completedValue = completedInMonth.reduce((sum, b) => sum + b.amountInr, 0);
    const outstandingAmount = completedInMonth
      .filter((b) => b.paymentStatus !== 'PAID')
      .reduce((sum, b) => sum + b.amountInr, 0);

    const workerOffers: WorkerOfferMetrics[] = workers.map((w) => {
      const attempts = bookings.flatMap((b) =>
        b.attempts.filter((a) => a.workerId === w.id && a.sentAtIso.startsWith(month)),
      );
      const accepted = attempts.filter((a) => a.outcome === 'ACCEPTED').length;
      const declined = attempts.filter((a) => a.outcome === 'DECLINED').length;
      const timedOut = attempts.filter((a) => a.outcome === 'TIMED_OUT').length;
      const withdrawn = attempts.filter((a) => a.outcome === 'WITHDRAWN').length;
      const pending = attempts.filter((a) => a.outcome === 'PENDING').length;
      const denominator = accepted + declined + timedOut;

      return {
        workerId: w.id,
        workerName: w.name,
        active: w.active,
        offered: attempts.length,
        accepted,
        declined,
        timedOut,
        withdrawn,
        pending,
        acceptanceRate: denominator > 0 ? Math.round((accepted / denominator) * 100) : null,
      };
    });

    const workerDelivery: WorkerDeliveryMetrics[] = workers.map((w) => {
      const jobs = completedInMonth.filter((b) => (b.actualWorkerId ?? b.assignedWorkerId) === w.id);
      const durations = jobs
        .map((b) => {
          if (b.actualStartIso && b.completedAtIso) {
            const diffMin = Math.round(
              (new Date(b.completedAtIso).getTime() - new Date(b.actualStartIso).getTime()) / 60000,
            );
            return diffMin > 0 && diffMin < 480 ? diffMin : b.durationMinutes;
          }
          return b.durationMinutes;
        })
        .filter((d) => d > 0);
      const avgMinutesPerWash =
        durations.length > 0
          ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length)
          : null;
      const paymentCollected = paidInMonth
        .filter((b) => b.collectorWorkerId === w.id)
        .reduce((s, b) => s + b.amountInr, 0);

      return {
        workerId: w.id,
        workerName: w.name,
        active: w.active,
        jobsFinished: jobs.length,
        avgMinutesPerWash,
        completedValue: jobs.reduce((s, b) => s + b.amountInr, 0),
        paymentCollected,
      };
    });

    const serviceRevenue = packages.map((pkg) => {
      const allPkgBookings = monthBookings.filter((b) => b.serviceId === pkg.id);
      const completedPkg = completedInMonth.filter((b) => b.serviceId === pkg.id);
      const value = completedPkg.reduce((s, b) => s + b.amountInr, 0);
      return {
        serviceId: pkg.id,
        serviceName: pkg.name,
        bookingsCount: allPkgBookings.length,
        completedCount: completedPkg.length,
        completedValue: value,
        sharePercent: completedValue > 0 ? Math.round((value / completedValue) * 100) : 0,
      };
    });

    return {
      month,
      totalBookings: monthBookings.length,
      completedJobs: completedInMonth.length,
      cancelledJobs: cancelledInMonth.length,
      completedValue,
      cashCollected,
      upiCollected,
      totalCollected: cashCollected + upiCollected,
      outstandingAmount,
      workerOffers,
      workerDelivery,
      serviceRevenue,
    };
  },
};
