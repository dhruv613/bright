export type VehicleCategoryKey = 'hatchback' | 'sedan' | 'suv_muv';

export interface CustomerUser {
  id: string;
  name: string;
  phone: string;
  email: string | null;
}

export interface CustomerAuthResponse {
  user: CustomerUser;
  csrfToken: string;
  serverNow: string;
}

export interface ServiceArea {
  id: string;
  name: string;
  zoneLabel: string;
  travelBufferMinutes: number;
  active: boolean;
  notes: string;
}

export interface VehicleCategory {
  key: VehicleCategoryKey;
  label: string;
  description: string;
  sampleModels: string[];
  active: boolean;
}

export interface WashPackage {
  id: string;
  name: string;
  description: string;
  inclusions: string[];
  durationMinutes: number;
  prices: Record<VehicleCategoryKey, number>;
  pricesPaise: Record<VehicleCategoryKey, number>;
  badge?: string | null;
}

export interface CatalogResponse {
  business: {
    companyName: string;
    city: string;
    state: string;
    phone: string;
    whatsapp: string;
    instagram: string;
    timezone: string;
    currency: string;
    maxAdvanceDays: number;
  };
  demoNotice?: string;
  serviceAreas: ServiceArea[];
  vehicleCategories: VehicleCategory[];
  packages: WashPackage[];
  serverNow: string;
  todayIst: string;
}

export interface SlotItem {
  slotMinutes: number;
  label: string;
  startUtc: string;
  endUtc: string;
  durationMinutes: number;
  travelBufferMinutes: number;
  available: boolean;
  reason?: string | null;
}

export interface AvailabilityResponse {
  date: string;
  serviceId: string;
  serviceAreaId: string;
  durationMinutes: number;
  timezone: string;
  slots: SlotItem[];
  serverNow: string;
}

export interface BookingConfirmation {
  reference: string;
  status: string;
  statusLabel: string;
  bookingDate: string;
  slotMinutes: number;
  serviceName: string;
  vehicleCategory: VehicleCategoryKey;
  locality: string;
  pricePaise: number;
  amountInr: number;
  trackingPath: string;
  trackingToken: string;
  accessUncertain: boolean;
  serverNow: string;
}

export interface TrackingView {
  reference: string;
  status: string;
  statusLabel: string;
  bookingDate: string;
  slotMinutes: number;
  timeLabel: string;
  serviceName: string;
  serviceInclusions: string[];
  durationMinutes: number;
  vehicleCategory: VehicleCategoryKey;
  vehicleModel: string;
  locality: string;
  address: string;
  pricePaise: number;
  amountInr: number;
  workerFirstName: string | null;
  paymentStatus: 'UNPAID' | 'PAID';
  paymentLabel: string;
  canCancel: boolean;
  canReschedule: boolean;
  pendingReschedule: {
    id: string;
    requestedDate: string;
    requestedSlotMinutes: number;
    timeLabel: string;
    reason: string;
    createdAtIso: string;
  } | null;
  timeline: { stage: string; label: string; done: boolean; atIso: string | null }[];
  support: { companyName: string; phone: string; whatsapp: string; city: string };
  csrfToken: string;
  serverNow: string;
}

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';

let trackCsrf: string | null = null;
let customerCsrf: string | null = null;

export const setTrackCsrf = (tok: string | null) => {
  trackCsrf = tok;
};

export const setCustomerCsrf = (tok: string | null) => {
  customerCsrf = tok;
};

const readCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
};

export class PublicApiError extends Error {
  status: number;
  code?: string;
  data?: Record<string, unknown>;

  constructor(message: string, status = 500, code?: string, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

type CsrfMode = 'none' | 'track' | 'customer';

async function req<T>(path: string, options: RequestInit = {}, csrfMode: CsrfMode = 'none'): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (csrfMode !== 'none' && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf =
      csrfMode === 'customer'
        ? (customerCsrf ?? readCookie('bright_customer_csrf'))
        : (trackCsrf ?? readCookie('bright_track_csrf'));
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code: string | undefined;
    let data: Record<string, unknown> | undefined;
    try {
      const json = (await res.json()) as { detail?: string | Record<string, unknown> };
      if (typeof json.detail === 'object' && json.detail !== null) {
        message = String(json.detail.message ?? message);
        code = typeof json.detail.code === 'string' ? json.detail.code : undefined;
        data = json.detail;
      } else if (typeof json.detail === 'string') {
        message = json.detail;
      }
    } catch {
      // ignore non-JSON
    }
    throw new PublicApiError(message, res.status, code, data);
  }
  return (await res.json()) as T;
}

export const customerAuthApi = {
  async me(): Promise<CustomerAuthResponse> {
    const res = await req<CustomerAuthResponse>('/customer/auth/me');
    setCustomerCsrf(res.csrfToken);
    return res;
  },
  async login(identifier: string, password: string): Promise<CustomerAuthResponse> {
    const res = await req<CustomerAuthResponse>('/customer/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setCustomerCsrf(res.csrfToken);
    return res;
  },
  async register(payload: {
    name: string;
    phone: string;
    email?: string;
    password: string;
  }): Promise<CustomerAuthResponse> {
    const res = await req<CustomerAuthResponse>('/customer/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setCustomerCsrf(res.csrfToken);
    return res;
  },
  async logout(): Promise<{ ok: boolean }> {
    try {
      return await req<{ ok: boolean }>('/customer/auth/logout', { method: 'POST' }, 'customer');
    } finally {
      setCustomerCsrf(null);
    }
  },
  async getMyBookings(): Promise<{ bookings: TrackingView[]; csrfToken: string; serverNow: string }> {
    const res = await req<{ bookings: TrackingView[]; csrfToken: string; serverNow: string }>('/customer/bookings');
    setCustomerCsrf(res.csrfToken);
    return res;
  },
  cancelMyBooking: (bookingId: string, reason: string) =>
    req<{ ok: boolean; status: string }>(
      `/customer/bookings/${encodeURIComponent(bookingId)}/cancel`,
      { method: 'POST', body: JSON.stringify({ reason }) },
      'customer',
    ),
  requestMyReschedule: (
    bookingId: string,
    requestedDate: string,
    requestedSlotMinutes: number,
    reason: string,
  ) =>
    req<{ ok: boolean; id: string; status: string }>(
      `/customer/bookings/${encodeURIComponent(bookingId)}/reschedule-request`,
      { method: 'POST', body: JSON.stringify({ requestedDate, requestedSlotMinutes, reason }) },
      'customer',
    ),
};

export const publicApi = {
  getCatalog: () => req<CatalogResponse>('/public/catalog'),
  getAvailability: (bookingDate: string, serviceId: string, serviceAreaId: string) =>
    req<AvailabilityResponse>(
      `/public/availability?bookingDate=${encodeURIComponent(bookingDate)}&serviceId=${encodeURIComponent(serviceId)}&serviceAreaId=${encodeURIComponent(serviceAreaId)}`,
    ),
  createBooking: (payload: Record<string, unknown>, idempotencyKey: string) =>
    req<BookingConfirmation>(
      '/public/bookings',
      {
        method: 'POST',
        headers: { 'X-Idempotency-Key': idempotencyKey },
        body: JSON.stringify(payload),
      },
      'customer',
    ),
  exchangeTrackingToken: async (token: string) => {
    const res = await req<{ ok: boolean; reference: string; csrfToken: string }>('/track/exchange', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    setTrackCsrf(res.csrfToken);
    return res;
  },
  getTrackMe: async () => {
    const res = await req<TrackingView>('/track/me');
    setTrackCsrf(res.csrfToken);
    return res;
  },
  cancelBooking: (reason: string) =>
    req<{ ok: boolean; status: string }>(
      '/track/cancel',
      { method: 'POST', body: JSON.stringify({ reason }) },
      'track',
    ),
  requestReschedule: (requestedDate: string, requestedSlotMinutes: number, reason: string) =>
    req<{ ok: boolean; id: string; status: string }>(
      '/track/reschedule-request',
      { method: 'POST', body: JSON.stringify({ requestedDate, requestedSlotMinutes, reason }) },
      'track',
    ),
};

export const getTodayIst = (): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '12';
  const d = parts.find((p) => p.type === 'day')?.value ?? '26';
  return `${y}-${m}-${d}`;
};

export const toTelHref = (phone: string): string => {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned.startsWith('+') ? cleaned : `+91${cleaned.slice(-10)}`}`;
};

export const toWhatsappHref = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}`;
};

export const formatInr = (amount: number): string =>
  `₹${Math.round(amount).toLocaleString('en-IN')}`;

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

export const formatSlotTime = (minutes: number): string => {
  const h24 = Math.floor(Math.max(0, minutes) / 60) % 24;
  const m = Math.max(0, minutes) % 60;
  return `${h24 % 12 || 12}:${String(m).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
};

export const addDaysIso = (dateStr: string, offset: number): string => {
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
