import type {
  Booking,
  BookingStatus,
  CompanySettings,
  CustomerSummary,
  DailyReportData,
  EligibilityPreviewResponse,
  MonthlyReportData,
  NotificationItem,
  PaymentMethod,
  ServiceArea,
  VehicleCategory,
  WashPackage,
  Worker,
} from '@/types';
import { apiDownloadCsv, apiRequest, setCsrfToken } from './apiClient';
import type { CreateBookingInput } from './mockStore';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: 'ADMIN' | 'WORKER';
  avatarInitials: string;
  workerId: string | null;
}

export interface AuthResponse {
  user: AuthUser;
  csrfToken: string;
  serverNow: string;
  todayIst: string;
}

export const authService = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setCsrfToken(res.csrfToken);
    return res;
  },
  requestEmailOtp(email: string): Promise<{ ok: boolean; email: string; expiresInMinutes: number; message: string }> {
    return apiRequest('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ email, portal: 'ADMIN' }),
    });
  },
  async verifyOtpAndResetPassword(email: string, code: string, newPassword: string): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/auth/otp/verify-reset', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword, portal: 'ADMIN' }),
    });
    setCsrfToken(res.csrfToken);
    return res;
  },
  async me(): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/auth/me');
    setCsrfToken(res.csrfToken);
    return res;
  },
  async logout(): Promise<void> {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setCsrfToken(null);
    }
  },
};

export const httpService = {
  getBookings(): Promise<Booking[]> {
    return apiRequest<Booking[]>('/admin/bookings');
  },
  getWorkers(): Promise<Worker[]> {
    return apiRequest<Worker[]>('/admin/workers');
  },
  getWashPackages(): Promise<WashPackage[]> {
    return apiRequest<WashPackage[]>('/admin/packages');
  },
  getVehicleCategories(): Promise<VehicleCategory[]> {
    return apiRequest<VehicleCategory[]>('/admin/vehicles');
  },
  getServiceAreas(): Promise<ServiceArea[]> {
    return apiRequest<ServiceArea[]>('/admin/service-areas');
  },
  getCustomers(): Promise<CustomerSummary[]> {
    return apiRequest<CustomerSummary[]>('/admin/customers');
  },
  getNotifications(): Promise<NotificationItem[]> {
    return apiRequest<NotificationItem[]>('/admin/notifications');
  },
  getSettings(): Promise<CompanySettings> {
    return apiRequest<CompanySettings>('/admin/settings');
  },
  getDailyReport(date: string): Promise<DailyReportData> {
    return apiRequest<DailyReportData>(`/admin/reports/daily?date=${encodeURIComponent(date)}`);
  },
  getMonthlyReport(month: string, workerId?: string): Promise<MonthlyReportData> {
    const qs = new URLSearchParams({ month });
    if (workerId && workerId !== 'ALL') qs.set('workerId', workerId);
    return apiRequest<MonthlyReportData>(`/admin/reports/monthly?${qs.toString()}`);
  },
  downloadDailyCsv(date: string): Promise<void> {
    return apiDownloadCsv(
      `/admin/reports/daily/csv?date=${encodeURIComponent(date)}`,
      `bright-daily-${date}.csv`,
    );
  },
  downloadMonthlyCsv(month: string, workerId?: string): Promise<void> {
    const qs = new URLSearchParams({ month });
    if (workerId && workerId !== 'ALL') qs.set('workerId', workerId);
    return apiDownloadCsv(`/admin/reports/monthly/csv?${qs.toString()}`, `bright-monthly-${month}.csv`);
  },
  getEligibilityPreview(bookingId: string): Promise<EligibilityPreviewResponse> {
    return apiRequest<EligibilityPreviewResponse>(`/admin/bookings/${encodeURIComponent(bookingId)}/eligibility`);
  },
  createManualBooking(input: CreateBookingInput): Promise<Booking> {
    return apiRequest<Booking>('/admin/bookings', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  broadcastOfferRound(bookingId: string, workerIds?: string[]): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${encodeURIComponent(bookingId)}/dispatch/broadcast`, {
      method: 'POST',
      body: JSON.stringify({ workerIds: workerIds && workerIds.length > 0 ? workerIds : null }),
    });
  },
  // Kept for compatibility with legacy call sites; broadcasts to the selected worker in live mode.
  sendWorkerOffer(bookingId: string, workerId: string): Promise<Booking> {
    return httpService.broadcastOfferRound(bookingId, [workerId]);
  },
  withdrawOfferRound(bookingId: string, reason = 'Withdrawn by admin'): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${encodeURIComponent(bookingId)}/dispatch/withdraw`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
  respondToOffer(
    bookingId: string,
    action: 'ACCEPT' | 'DECLINE' | 'EXPIRE' | 'WITHDRAW',
    reason?: string,
  ): Promise<Booking> {
    if (action === 'WITHDRAW') {
      return httpService.withdrawOfferRound(bookingId, reason ?? 'Withdrawn by admin');
    }
    return Promise.reject(
      new Error('Simulated Accept/Decline/Expire are disabled in live mode. Workers respond from the Worker panel.'),
    );
  },
  reassignBooking(
    bookingId: string,
    newWorkerId: string,
    reason: string,
    autoBroadcast = true,
  ): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${encodeURIComponent(bookingId)}/dispatch/reassign`, {
      method: 'POST',
      body: JSON.stringify({
        reason,
        autoBroadcast,
        workerIds: newWorkerId ? [newWorkerId] : null,
      }),
    });
  },
  reassignAndBroadcast(
    bookingId: string,
    reason: string,
    workerIds?: string[],
  ): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${encodeURIComponent(bookingId)}/dispatch/reassign`, {
      method: 'POST',
      body: JSON.stringify({
        reason,
        autoBroadcast: true,
        workerIds: workerIds && workerIds.length > 0 ? workerIds : null,
      }),
    });
  },
  advanceBookingStatus(_bookingId: string, _nextStatus: BookingStatus): Promise<Booking> {
    return Promise.reject(
      new Error('Worker job stages (En Route / Start / Complete) must be updated by the assigned worker.'),
    );
  },
  rescheduleBooking(
    bookingId: string,
    newDate: string,
    newSlotMinutes: number,
    reason: string,
  ): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${encodeURIComponent(bookingId)}/reschedule`, {
      method: 'POST',
      body: JSON.stringify({ newDate, newSlotMinutes, reason }),
    });
  },
  approveRescheduleRequest(bookingId: string, reqId: string): Promise<Booking> {
    return apiRequest<Booking>(
      `/admin/bookings/${encodeURIComponent(bookingId)}/reschedule-requests/${encodeURIComponent(reqId)}/approve`,
      { method: 'POST' },
    );
  },
  rejectRescheduleRequest(bookingId: string, reqId: string): Promise<Booking> {
    return apiRequest<Booking>(
      `/admin/bookings/${encodeURIComponent(bookingId)}/reschedule-requests/${encodeURIComponent(reqId)}/reject`,
      { method: 'POST' },
    );
  },
  cancelBooking(bookingId: string, reason: string): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
  resolveBookingIssue(bookingId: string): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${encodeURIComponent(bookingId)}/issue/resolve`, {
      method: 'POST',
    });
  },
  confirmPayment(
    bookingId: string,
    method: PaymentMethod,
    collectorWorkerId: string | null,
    note?: string,
    collectedDateIst?: string,
  ): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${encodeURIComponent(bookingId)}/payments/confirm`, {
      method: 'POST',
      body: JSON.stringify({
        method,
        collectorWorkerId,
        note: note ?? null,
        collectedDateIst: collectedDateIst ?? null,
      }),
    });
  },
  saveWorker(
    input: Omit<Worker, 'id' | 'leaves' | 'joinedDate'> & { id?: string; email?: string; password?: string },
  ): Promise<Worker> {
    return apiRequest<Worker>('/admin/workers', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  toggleWorkerActive(workerId: string): Promise<{ worker: Worker; flaggedBookings: number }> {
    return apiRequest<{ worker: Worker; flaggedBookings: number }>(
      `/admin/workers/${encodeURIComponent(workerId)}/toggle-active`,
      { method: 'POST' },
    );
  },
  approveWorker(workerId: string): Promise<Worker> {
    return apiRequest<Worker>(`/admin/workers/${encodeURIComponent(workerId)}/approve`, {
      method: 'POST',
    });
  },
  rejectWorker(workerId: string, reason = 'Application rejected by admin'): Promise<Worker> {
    return apiRequest<Worker>(`/admin/workers/${encodeURIComponent(workerId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
  addWorkerLeave(
    workerId: string,
    leave: { startDate: string; endDate: string; reason: string },
  ): Promise<Worker> {
    return apiRequest<Worker>(`/admin/workers/${encodeURIComponent(workerId)}/leaves`, {
      method: 'POST',
      body: JSON.stringify(leave),
    });
  },
  removeWorkerLeave(workerId: string, leaveId: string): Promise<Worker> {
    return apiRequest<Worker>(
      `/admin/workers/${encodeURIComponent(workerId)}/leaves/${encodeURIComponent(leaveId)}`,
      { method: 'DELETE' },
    );
  },
  saveWashPackage(pkg: WashPackage): Promise<WashPackage> {
    return apiRequest<WashPackage>(`/admin/packages/${encodeURIComponent(pkg.id)}`, {
      method: 'PUT',
      body: JSON.stringify(pkg),
    });
  },
  saveVehicleCategory(cat: VehicleCategory): Promise<VehicleCategory> {
    return apiRequest<VehicleCategory>(`/admin/vehicles/${encodeURIComponent(cat.key)}`, {
      method: 'PUT',
      body: JSON.stringify(cat),
    });
  },
  saveServiceArea(area: ServiceArea): Promise<ServiceArea> {
    return apiRequest<ServiceArea>(`/admin/service-areas/${encodeURIComponent(area.id)}`, {
      method: 'PUT',
      body: JSON.stringify(area),
    });
  },
  markNotificationRead(id: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(`/admin/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    });
  },
  markAllNotificationsRead(): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>('/admin/notifications/read-all', { method: 'POST' });
  },
  updateSettings(next: CompanySettings): Promise<CompanySettings> {
    return apiRequest<CompanySettings>('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        ...next,
        dispatchMode: next.dispatchMode ?? (next.singleWorkerOfferMode ? 'SINGLE_TARGET' : 'GROUP_BROADCAST'),
      }),
    });
  },
};
