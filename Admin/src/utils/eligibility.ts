import type { Booking, EligibilityResult, Worker } from '@/types';
import { formatSlotTime } from './format';

export const checkWorkerEligibility = (
  worker: Worker,
  booking: Pick<Booking, 'id' | 'bookingDate' | 'slotMinutes' | 'durationMinutes' | 'locality'>,
  allBookings: Booking[],
  bufferMinutes = 20,
): EligibilityResult => {
  if (!worker.active) {
    return { eligible: false, code: 'INACTIVE', reason: 'Worker is deactivated' };
  }

  const onLeave = worker.leaves.find(
    (leave) => booking.bookingDate >= leave.startDate && booking.bookingDate <= leave.endDate,
  );
  if (onLeave) {
    return { eligible: false, code: 'ON_LEAVE', reason: `On leave (${onLeave.reason})` };
  }

  const jobEndWithBuffer = booking.slotMinutes + booking.durationMinutes + bufferMinutes;
  if (booking.slotMinutes < worker.shiftStartMinutes || jobEndWithBuffer > worker.shiftEndMinutes) {
    return {
      eligible: false,
      code: 'OUTSIDE_SHIFT',
      reason: `Outside shift (${formatSlotTime(worker.shiftStartMinutes)}–${formatSlotTime(worker.shiftEndMinutes)})`,
    };
  }

  if (worker.serviceAreas.length > 0 && !worker.serviceAreas.includes(booking.locality)) {
    return {
      eligible: false,
      code: 'OUTSIDE_AREA',
      reason: `Not mapped to ${booking.locality}`,
    };
  }

  const overlapping = allBookings.find((other) => {
    if (other.id === booking.id) return false;
    if (other.bookingDate !== booking.bookingDate) return false;
    // Pending invitations (OFFERED) do NOT reserve any individual worker.
    if (other.status === 'CANCELLED' || other.status === 'REQUESTED' || other.status === 'OFFERED') return false;
    if (other.assignedWorkerId !== worker.id) return false;

    const otherEnd = other.slotMinutes + other.durationMinutes + bufferMinutes;
    return other.slotMinutes < jobEndWithBuffer && otherEnd > booking.slotMinutes;
  });

  if (overlapping) {
    return {
      eligible: false,
      code: 'OVERLAP',
      reason: `Busy with ${overlapping.id} (${formatSlotTime(overlapping.slotMinutes)} + buffer)`,
    };
  }

  return { eligible: true, code: 'OK', reason: 'Available for this slot' };
};

export const getWorkerLiveStatus = (
  worker: Worker,
  allBookings: Booking[],
  todayIst: string,
): { label: string; color: 'success' | 'info' | 'warning' | 'error' | 'default' } => {
  if (!worker.active) return { label: 'Inactive', color: 'default' };
  const onLeave = worker.leaves.some(
    (leave) => todayIst >= leave.startDate && todayIst <= leave.endDate,
  );
  if (onLeave) return { label: 'On Leave', color: 'error' };

  const inProgress = allBookings.find(
    (b) => b.bookingDate === todayIst && b.assignedWorkerId === worker.id && b.status === 'IN_PROGRESS',
  );
  if (inProgress) return { label: 'In Progress', color: 'info' };

  const enRoute = allBookings.find(
    (b) => b.bookingDate === todayIst && b.assignedWorkerId === worker.id && b.status === 'EN_ROUTE',
  );
  if (enRoute) return { label: 'En Route', color: 'warning' };

  const offered = allBookings.find(
    (b) =>
      b.bookingDate === todayIst &&
      b.status === 'OFFERED' &&
      (b.activeRound
        ? b.activeRound.recipients.some((r) => r.workerId === worker.id && r.outcome === 'PENDING')
        : b.activeOffer?.workerId === worker.id),
  );
  if (offered) return { label: 'Offer Pending', color: 'warning' };

  return { label: 'Available', color: 'success' };
};
