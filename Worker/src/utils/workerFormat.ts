export const formatInrPaise = (paise: number): string =>
  `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;

export const formatIstDate = (dateStr: string): string => {
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
};

export const formatCountdown = (
  expiresAtIso: string,
  nowMs: number,
): { label: string; expired: boolean; urgent: boolean } => {
  const diffSec = Math.floor((new Date(expiresAtIso).getTime() - nowMs) / 1000);
  if (diffSec <= 0) return { label: 'Expired', expired: true, urgent: true };
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return {
    label: `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
    expired: false,
    urgent: diffSec <= 180,
  };
};

export const getVehicleLabel = (cat: string): string => {
  if (cat === 'hatchback') return 'Hatchback';
  if (cat === 'sedan') return 'Sedan';
  if (cat === 'suv_muv') return 'SUV/MUV';
  return cat;
};

export const buildDirectionsUrl = (
  address: string,
  locality: string,
  coords?: { lat: number; lng: number } | null,
): string => {
  const dest = coords ? `${coords.lat},${coords.lng}` : `${address}, ${locality}, Mehsana, Gujarat`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
};

export const newIdemKey = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const mapOfferErrorMessage = (code?: string, fallback?: string): string => {
  switch (code) {
    case 'ALREADY_CLAIMED':
      return 'Another worker accepted this wash.';
    case 'EXPIRED':
      return 'This offer window has expired.';
    case 'WITHDRAWN':
      return 'Dispatch withdrew this offer.';
    case 'NO_LONGER_ELIGIBLE':
      return 'You are no longer eligible for this slot or area.';
    case 'SLOT_CONFLICT':
      return 'This wash overlaps an existing reserved visit (incl. travel buffer).';
    case 'BOOKING_CANCELLED':
      return 'The customer cancelled this booking.';
    default:
      return fallback || 'This offer is no longer available.';
  }
};
