import { useQuery } from '@tanstack/react-query';
import { workerService } from '@/services/workerHttpService';

export const WQK = {
  profile: ['worker', 'profile'] as const,
  offers: ['worker', 'offers'] as const,
  jobs: ['worker', 'jobs'] as const,
  job: (id: string) => ['worker', 'job', id] as const,
  history: ['worker', 'history'] as const,
  payments: ['worker', 'payments'] as const,
  notifications: ['worker', 'notifications'] as const,
};

const POLL_MS = 15_000;

export const useWorkerProfile = () =>
  useQuery({ queryKey: WQK.profile, queryFn: () => workerService.getProfile(), refetchInterval: POLL_MS, refetchIntervalInBackground: false });

export const useWorkerOffers = () =>
  useQuery({ queryKey: WQK.offers, queryFn: () => workerService.getOffers(), refetchInterval: POLL_MS, refetchIntervalInBackground: false });

export const useWorkerJobs = () =>
  useQuery({ queryKey: WQK.jobs, queryFn: () => workerService.getJobs(), refetchInterval: POLL_MS, refetchIntervalInBackground: false });

export const useWorkerJobDetail = (bookingId: string | undefined) =>
  useQuery({
    queryKey: WQK.job(bookingId ?? ''),
    queryFn: () => workerService.getJobDetail(bookingId!),
    enabled: Boolean(bookingId),
    retry: false,
    staleTime: 0,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
  });

export const useWorkerHistory = () =>
  useQuery({ queryKey: WQK.history, queryFn: () => workerService.getHistory() });

export const useWorkerPaymentReports = () =>
  useQuery({ queryKey: WQK.payments, queryFn: () => workerService.getPaymentReports() });

export const useWorkerNotifications = () =>
  useQuery({ queryKey: WQK.notifications, queryFn: () => workerService.getNotifications(), refetchInterval: POLL_MS, refetchIntervalInBackground: false });
