import type {
  ActiveVisit,
  JobSummary,
  PaymentMethod,
  PaymentReportItem,
  WorkerAuthResponse,
  WorkerNotification,
  WorkerOffer,
  WorkerProfile,
} from '@/types/worker';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';

let inMemoryCsrf: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setWorkerCsrf = (token: string | null) => {
  inMemoryCsrf = token;
};

export const setWorkerUnauthorizedHandler = (cb: (() => void) | null) => {
  onUnauthorized = cb;
};

const readCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
};

export class WorkerApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = 'WorkerApiError';
    this.status = status;
    this.code = code;
  }
}

export async function workerRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const csrf = inMemoryCsrf ?? readCookie('bright_csrf');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (isMutation && csrf) {
    headers['X-CSRF-Token'] = csrf;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (res.status === 401 && !path.startsWith('/auth/login') && onUnauthorized) {
    onUnauthorized();
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code: string | undefined;
    try {
      const payload = (await res.json()) as {
        detail?: string | { message?: string; code?: string };
      };
      if (typeof payload.detail === 'object' && payload.detail !== null) {
        message = payload.detail.message ?? message;
        code = payload.detail.code;
      } else if (typeof payload.detail === 'string') {
        message = payload.detail;
      }
    } catch {
      // ignore non-JSON
    }
    throw new WorkerApiError(message, res.status, code);
  }

  return (await res.json()) as T;
}

export const workerService = {
  async login(email: string, password: string): Promise<WorkerAuthResponse> {
    const res = await workerRequest<WorkerAuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, portal: 'WORKER' }),
    });
    setWorkerCsrf(res.csrfToken);
    return res;
  },
  async getPublicAreas(): Promise<{ id: string; name: string; zoneLabel: string }[]> {
    const res = await workerRequest<{ serviceAreas?: { id: string; name: string; zoneLabel: string }[] }>(
      '/public/catalog',
    );
    return res.serviceAreas ?? [];
  },
  registerWorker(payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    roleLabel?: string;
    serviceAreaIds: string[];
  }): Promise<{ ok: boolean; status: string; workerId: string; email: string; message: string }> {
    return workerRequest('/auth/register-worker', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  requestEmailOtp(email: string): Promise<{ ok: boolean; email: string; expiresInMinutes: number; message: string }> {
    return workerRequest('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ email, portal: 'WORKER' }),
    });
  },
  async verifyOtpAndResetPassword(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<WorkerAuthResponse> {
    const res = await workerRequest<WorkerAuthResponse>('/auth/otp/verify-reset', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword, portal: 'WORKER' }),
    });
    setWorkerCsrf(res.csrfToken);
    return res;
  },
  async meAuth(): Promise<WorkerAuthResponse> {
    const res = await workerRequest<WorkerAuthResponse>('/auth/me');
    setWorkerCsrf(res.csrfToken);
    return res;
  },
  async updateProfile(payload: { name?: string; avatarUrl?: string | null }): Promise<WorkerAuthResponse> {
    const res = await workerRequest<WorkerAuthResponse>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    setWorkerCsrf(res.csrfToken);
    return res;
  },
  async logout(): Promise<void> {
    try {
      await workerRequest('/auth/logout', { method: 'POST' });
    } finally {
      setWorkerCsrf(null);
    }
  },
  getProfile(): Promise<WorkerProfile> {
    return workerRequest<WorkerProfile>('/worker/me');
  },
  getOffers(): Promise<{ offers: WorkerOffer[]; serverNow: string }> {
    return workerRequest<{ offers: WorkerOffer[]; serverNow: string }>('/worker/offers');
  },
  acceptOffer(invitationId: string, idempotencyKey: string): Promise<ActiveVisit> {
    return workerRequest<ActiveVisit>(`/worker/offers/${encodeURIComponent(invitationId)}/accept`, {
      method: 'POST',
      headers: { 'X-Idempotency-Key': idempotencyKey },
    });
  },
  declineOffer(invitationId: string, reason: string): Promise<{ ok: boolean; roundClosed: boolean }> {
    return workerRequest<{ ok: boolean; roundClosed: boolean }>(
      `/worker/offers/${encodeURIComponent(invitationId)}/decline`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
    );
  },
  getJobs(): Promise<{ jobs: JobSummary[]; serverNow: string; todayIst: string }> {
    return workerRequest<{ jobs: JobSummary[]; serverNow: string; todayIst: string }>('/worker/jobs');
  },
  getJobDetail(bookingId: string): Promise<ActiveVisit | JobSummary> {
    return workerRequest<ActiveVisit | JobSummary>(`/worker/jobs/${encodeURIComponent(bookingId)}`);
  },
  startTravel(bookingId: string): Promise<ActiveVisit> {
    return workerRequest<ActiveVisit>(`/worker/jobs/${encodeURIComponent(bookingId)}/travel`, {
      method: 'POST',
    });
  },
  startWash(bookingId: string): Promise<ActiveVisit> {
    return workerRequest<ActiveVisit>(`/worker/jobs/${encodeURIComponent(bookingId)}/start`, {
      method: 'POST',
    });
  },
  toggleChecklist(
    bookingId: string,
    itemKey: string,
    completed: boolean,
  ): Promise<{ ok: boolean; completedCount: number; totalCount: number }> {
    return workerRequest(
      `/worker/jobs/${encodeURIComponent(bookingId)}/checklist/${encodeURIComponent(itemKey)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ completed }),
      },
    );
  },
  createIssue(bookingId: string, type: string, note: string) {
    return workerRequest(`/worker/jobs/${encodeURIComponent(bookingId)}/issues`, {
      method: 'POST',
      body: JSON.stringify({ type, note }),
    });
  },
  finishWash(bookingId: string, serviceNotes: string, idempotencyKey: string): Promise<JobSummary> {
    return workerRequest<JobSummary>(`/worker/jobs/${encodeURIComponent(bookingId)}/finish`, {
      method: 'POST',
      headers: { 'X-Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ serviceNotes: serviceNotes || null }),
    });
  },
  reportPayment(bookingId: string, method: PaymentMethod, note: string, idempotencyKey: string) {
    return workerRequest(`/worker/jobs/${encodeURIComponent(bookingId)}/payment-report`, {
      method: 'POST',
      headers: { 'X-Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ method, note: note || null }),
    });
  },
  getHistory(): Promise<{ history: JobSummary[]; serverNow: string }> {
    return workerRequest<{ history: JobSummary[]; serverNow: string }>('/worker/history');
  },
  getPaymentReports(): Promise<{ reports: PaymentReportItem[] }> {
    return workerRequest<{ reports: PaymentReportItem[] }>('/worker/payment-reports');
  },
  getNotifications(): Promise<{ notifications: WorkerNotification[] }> {
    return workerRequest<{ notifications: WorkerNotification[] }>('/worker/notifications');
  },
  markNotificationRead(id: string) {
    return workerRequest(`/worker/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
  },
};
