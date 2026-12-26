import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminService, type CreateBookingInput } from '@/services';
import type {
  BookingStatus,
  CompanySettings,
  PaymentMethod,
  ServiceArea,
  VehicleCategory,
  WashPackage,
  Worker,
} from '@/types';
import { useToast } from '@/components/common/ToastProvider';

export const QK = {
  bookings: ['bookings'] as const,
  workers: ['workers'] as const,
  packages: ['packages'] as const,
  vehicles: ['vehicles'] as const,
  areas: ['areas'] as const,
  customers: ['customers'] as const,
  notifications: ['notifications'] as const,
  settings: ['settings'] as const,
  eligibility: (bookingId: string) => ['eligibility', bookingId] as const,
  dailyReport: (date: string) => ['dailyReport', date] as const,
  monthlyReport: (month: string) => ['monthlyReport', month] as const,
};

const POLL_MS = 15_000;

export const useBookings = () =>
  useQuery({
    queryKey: QK.bookings,
    queryFn: () => adminService.getBookings(),
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
  });

export const useWorkers = () =>
  useQuery({
    queryKey: QK.workers,
    queryFn: () => adminService.getWorkers(),
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
  });

export const useWashPackages = () =>
  useQuery({ queryKey: QK.packages, queryFn: () => adminService.getWashPackages() });

export const useVehicleCategories = () =>
  useQuery({ queryKey: QK.vehicles, queryFn: () => adminService.getVehicleCategories() });

export const useServiceAreas = () =>
  useQuery({ queryKey: QK.areas, queryFn: () => adminService.getServiceAreas() });

export const useCustomers = () =>
  useQuery({
    queryKey: QK.customers,
    queryFn: () => adminService.getCustomers(),
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
  });

export const useNotifications = () =>
  useQuery({
    queryKey: QK.notifications,
    queryFn: () => adminService.getNotifications(),
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
  });

export const useSettings = () =>
  useQuery({ queryKey: QK.settings, queryFn: () => adminService.getSettings() });

export const useEligibilityPreview = (bookingId: string | null) =>
  useQuery({
    queryKey: QK.eligibility(bookingId ?? ''),
    queryFn: () => adminService.getEligibilityPreview(bookingId!),
    enabled: Boolean(bookingId),
    staleTime: 0,
  });

export const useDailyReport = (date: string) =>
  useQuery({ queryKey: QK.dailyReport(date), queryFn: () => adminService.getDailyReport(date) });

export const useMonthlyReport = (month: string, workerId?: string) =>
  useQuery({
    queryKey: [...QK.monthlyReport(month), workerId ?? 'ALL'],
    queryFn: () => adminService.getMonthlyReport(month, workerId),
  });

const invalidateOperational = (qc: ReturnType<typeof useQueryClient>) => {
  void qc.invalidateQueries({ queryKey: QK.bookings });
  void qc.invalidateQueries({ queryKey: QK.customers });
  void qc.invalidateQueries({ queryKey: QK.notifications });
  void qc.invalidateQueries({ queryKey: ['dailyReport'] });
  void qc.invalidateQueries({ queryKey: ['monthlyReport'] });
};

export const useCreateBooking = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (input: CreateBookingInput) => adminService.createManualBooking(input),
    onSuccess: (created) => {
      invalidateOperational(qc);
      toast.success(`Manual booking ${created.id} created.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useBroadcastOfferRound = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ bookingId, workerIds }: { bookingId: string; workerIds?: string[] }) =>
      adminService.broadcastOfferRound(bookingId, workerIds),
    onSuccess: (b) => {
      invalidateOperational(qc);
      const count = b.activeRound?.recipientCount ?? 1;
      toast.success(`Shared offer sent to ${count} eligible worker(s) for ${b.id}.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useWithdrawOfferRound = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { bookingId: string; reason?: string }) =>
      adminService.withdrawOfferRound(bookingId, reason),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.info(`Active dispatch round withdrawn for ${b.id}.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useReassignAndBroadcast = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({
      bookingId,
      reason,
      workerIds,
    }: {
      bookingId: string;
      reason: string;
      workerIds?: string[];
    }) => adminService.reassignAndBroadcast(bookingId, reason, workerIds),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.success(`Booking ${b.id} reopened and broadcast to eligible worker(s).`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useApproveRescheduleRequest = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ bookingId, reqId }: { bookingId: string; reqId: string }) =>
      adminService.approveRescheduleRequest(bookingId, reqId),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.success(`Reschedule request approved for ${b.id}. Reopened for dispatch.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useRejectRescheduleRequest = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ bookingId, reqId }: { bookingId: string; reqId: string }) =>
      adminService.rejectRescheduleRequest(bookingId, reqId),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.info(`Reschedule request declined for ${b.id}. Original visit kept.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useSendWorkerOffer = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ bookingId, workerId }: { bookingId: string; workerId: string }) =>
      adminService.sendWorkerOffer(bookingId, workerId),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.success(`10-minute offer sent for ${b.id}.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useRespondToOffer = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({
      bookingId,
      action,
      reason,
    }: {
      bookingId: string;
      action: 'ACCEPT' | 'DECLINE' | 'EXPIRE' | 'WITHDRAW';
      reason?: string;
    }) => adminService.respondToOffer(bookingId, action, reason),
    onSuccess: (b, vars) => {
      invalidateOperational(qc);
      if (vars.action === 'ACCEPT') toast.success(`${b.id} accepted & confirmed.`);
      else if (vars.action === 'DECLINE') toast.warning(`${b.id} declined — returned to queue.`);
      else if (vars.action === 'EXPIRE') toast.warning(`${b.id} offer expired — returned to queue.`);
      else toast.info(`Offer withdrawn for ${b.id}.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useReassignBooking = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({
      bookingId,
      newWorkerId,
      reason,
    }: {
      bookingId: string;
      newWorkerId: string;
      reason: string;
    }) => adminService.reassignBooking(bookingId, newWorkerId, reason),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.success(`Reassignment offer sent for ${b.id}.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useAdvanceBookingStatus = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ bookingId, nextStatus }: { bookingId: string; nextStatus: BookingStatus }) =>
      adminService.advanceBookingStatus(bookingId, nextStatus),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.success(`${b.id} updated to ${b.status.replace('_', ' ')}.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useRescheduleBooking = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({
      bookingId,
      newDate,
      newSlotMinutes,
      reason,
    }: {
      bookingId: string;
      newDate: string;
      newSlotMinutes: number;
      reason: string;
    }) => adminService.rescheduleBooking(bookingId, newDate, newSlotMinutes, reason),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.success(`${b.id} rescheduled and reopened for dispatch.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useCancelBooking = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { bookingId: string; reason: string }) =>
      adminService.cancelBooking(bookingId, reason),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.warning(`${b.id} cancelled. Capacity released.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useResolveIssue = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (bookingId: string) => adminService.resolveBookingIssue(bookingId),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.success(`Issue resolved on ${b.id}.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useConfirmPayment = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({
      bookingId,
      method,
      collectorWorkerId,
      note,
      collectedDateIst,
    }: {
      bookingId: string;
      method: PaymentMethod;
      collectorWorkerId: string | null;
      note?: string;
      collectedDateIst?: string;
    }) => adminService.confirmPayment(bookingId, method, collectorWorkerId, note, collectedDateIst),
    onSuccess: (b) => {
      invalidateOperational(qc);
      toast.success(`Payment confirmed for ${b.id} (${b.paymentMethod}).`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useSaveWorker = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (
      input: Omit<Worker, 'id' | 'leaves' | 'joinedDate'> & { id?: string; email?: string; password?: string },
    ) => adminService.saveWorker(input),
    onSuccess: (w) => {
      void qc.invalidateQueries({ queryKey: QK.workers });
      toast.success(`Worker ${w.name} saved.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useApproveWorker = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (workerId: string) => adminService.approveWorker(workerId),
    onSuccess: (w) => {
      void qc.invalidateQueries({ queryKey: QK.workers });
      void qc.invalidateQueries({ queryKey: QK.notifications });
      toast.success(`${w.name} approved and activated for dispatch.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useRejectWorker = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ workerId, reason }: { workerId: string; reason?: string }) =>
      adminService.rejectWorker(workerId, reason),
    onSuccess: (w) => {
      void qc.invalidateQueries({ queryKey: QK.workers });
      void qc.invalidateQueries({ queryKey: QK.notifications });
      toast.info(`${w.name}'s registration was rejected.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useToggleWorkerActive = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (workerId: string) => adminService.toggleWorkerActive(workerId),
    onSuccess: ({ worker, flaggedBookings }) => {
      void qc.invalidateQueries({ queryKey: QK.workers });
      invalidateOperational(qc);
      toast.warning(
        worker.active
          ? `${worker.name} reactivated.`
          : `${worker.name} deactivated${flaggedBookings > 0 ? ` (${flaggedBookings} future job(s) returned to queue)` : ''}.`,
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useAddWorkerLeave = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({
      workerId,
      leave,
    }: {
      workerId: string;
      leave: { startDate: string; endDate: string; reason: string };
    }) => adminService.addWorkerLeave(workerId, leave),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QK.workers });
      toast.success('Leave added.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useRemoveWorkerLeave = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ workerId, leaveId }: { workerId: string; leaveId: string }) =>
      adminService.removeWorkerLeave(workerId, leaveId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QK.workers });
      toast.info('Leave removed.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useSaveWashPackage = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (pkg: WashPackage) => adminService.saveWashPackage(pkg),
    onSuccess: (pkg) => {
      void qc.invalidateQueries({ queryKey: QK.packages });
      toast.success(`Package "${pkg.name}" updated.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useSaveVehicleCategory = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (cat: VehicleCategory) => adminService.saveVehicleCategory(cat),
    onSuccess: (cat) => {
      void qc.invalidateQueries({ queryKey: QK.vehicles });
      toast.success(`${cat.label} category updated.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useSaveServiceArea = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (area: ServiceArea) => adminService.saveServiceArea(area),
    onSuccess: (area) => {
      void qc.invalidateQueries({ queryKey: QK.areas });
      toast.success(`Area "${area.name}" saved.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
};

export const useMarkNotificationRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminService.markNotificationRead(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: QK.notifications }),
  });
};

export const useMarkAllNotificationsRead = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: () => adminService.markAllNotificationsRead(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QK.notifications });
      toast.success('All notifications marked read.');
    },
  });
};

export const useUpdateSettings = () => {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (next: CompanySettings) => adminService.updateSettings(next),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QK.settings });
      toast.success('Company settings saved.');
    },
    onError: (err: Error) => toast.error(err.message),
  });
};
