import { API_CONFIG } from '@/services/apiClient';

export const getTodayIst = (): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '12';
  const d = parts.find((p) => p.type === 'day')?.value ?? '23';
  return `${y}-${m}-${d}`;
};

export const getCurrentIstMonth = (): string => getTodayIst().slice(0, 7);

export const DEMO_TODAY_IST = API_CONFIG.useMocks ? '2026-12-22' : getTodayIst();
/** `offset` days from an IST calendar date (negative = earlier). */
export const shiftIstDate = (dateStr: string, offset: number): string => {
  const date = new Date(`${dateStr}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};

export const greetingForNow = (now = new Date()): string => {
  const hour = Number(
    new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(now),
  );
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
};

export const DEMO_NOW_MINUTES = 660; // 11:00 AM IST baseline for explicit mock mode only

export const formatInr = (amount: number): string =>
  `₹${Math.round(amount).toLocaleString('en-IN')}`;

export const formatSlotTime = (minutes: number): string => {
  const clamped = Math.max(0, minutes);
  const hours24 = Math.floor(clamped / 60) % 24;
  const mins = clamped % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${period}`;
};

export const formatMinutesRange = (start: number, duration: number): string =>
  `${formatSlotTime(start)} – ${formatSlotTime(start + duration)}`;

export const minutesToInputTime = (minutes: number): string => {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

export const inputTimeToMinutes = (value: string): number => {
  const [h, m] = value.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
};

export const formatIstDate = (dateStr: string, full = false): string => {
  const date = new Date(`${dateStr}T12:00:00+05:30`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    ...(full ? { weekday: 'short', year: 'numeric' } : {}),
  });
};

export const formatIstHeaderDate = (dateStr = DEMO_TODAY_IST): string => {
  const date = new Date(`${dateStr}T12:00:00+05:30`);
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatIstMonth = (monthStr: string): string => {
  const date = new Date(`${monthStr}-15T12:00:00+05:30`);
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'long',
    year: 'numeric',
  });
};

export const formatIstTimeFromIso = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

export const formatIstDateTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

export const formatCountdown = (expiresAtIso: string, nowMs: number): { label: string; expired: boolean; urgent: boolean } => {
  const diffSec = Math.floor((new Date(expiresAtIso).getTime() - nowMs) / 1000);
  if (diffSec <= 0) {
    return { label: 'Expired', expired: true, urgent: true };
  }
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    label: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    expired: false,
    urgent: diffSec <= 180,
  };
};

export const normalizePhone = (phone: string): string => phone.replace(/\D/g, '').slice(-10);

export const getVehicleLabel = (key: string): string => {
  switch (key) {
    case 'hatchback':
      return 'Hatchback';
    case 'sedan':
      return 'Sedan';
    case 'suv_muv':
      return 'SUV/MUV';
    default:
      return key;
  }
};

export const getBookingStatusLabel = (status: string): string => {
  switch (status) {
    case 'REQUESTED':
      return 'Requested';
    case 'OFFERED':
      return 'Offered';
    case 'CONFIRMED':
      return 'Confirmed';
    case 'EN_ROUTE':
      return 'En Route';
    case 'IN_PROGRESS':
      return 'In Progress';
    case 'COMPLETED':
      return 'Completed';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return status;
  }
};

export const shiftDateStr = (dateStr: string, offsetDays: number): string => {
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};
