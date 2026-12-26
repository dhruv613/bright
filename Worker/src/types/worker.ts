export type VehicleCategoryKey = 'hatchback' | 'sedan' | 'suv_muv';
export type PaymentMethod = 'CASH' | 'UPI';
export type PaymentStatus = 'UNPAID' | 'PENDING_REVIEW' | 'PAID';
export type BookingStatus =
  | 'REQUESTED'
  | 'OFFERED'
  | 'CONFIRMED'
  | 'EN_ROUTE'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export interface WorkerUser {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: 'ADMIN' | 'WORKER';
  avatarInitials: string;
  avatarUrl?: string | null;
  workerId: string | null;
}

export interface WorkerAuthResponse {
  user: WorkerUser;
  csrfToken: string;
  serverNow: string;
  todayIst: string;
}

/** STRICTLY REDACTED pre-acceptance offer — contains ZERO customer PII. */
export interface WorkerOffer {
  invitationId: string;
  roundId: string;
  serviceName: string;
  vehicleCategory: VehicleCategoryKey;
  locality: string;
  bookingDate: string;
  slotMinutes: number;
  timeLabel: string;
  durationMinutes: number;
  hasParkingPermission: boolean;
  hasWater: boolean;
  hasPower: boolean;
  accessUncertain: boolean;
  sharedOfferNotice: string;
  sentAtIso: string;
  expiresAtIso: string;
  serverNow: string;
}

export interface ChecklistItem {
  id: string;
  itemKey: string;
  label: string;
  completed: boolean;
  completedAtIso?: string | null;
}

export interface VisitIssue {
  id: string;
  type: 'NO_ACCESS' | 'CUSTOMER_ABSENT' | 'WEATHER' | 'MISSING_UTILITIES' | 'OTHER';
  note: string;
  resolved: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

/** Full visit detail — ONLY returned for the winning assigned worker while active. */
export interface ActiveVisit {
  id: string;
  redacted: false;
  bookingDate: string;
  slotMinutes: number;
  timeLabel: string;
  serviceName: string;
  durationMinutes: number;
  pricePaise: number;
  amountInr: number;
  status: BookingStatus;
  customerName: string;
  customerPhone: string;
  vehicleModel: string;
  vehicleCategory: VehicleCategoryKey;
  locality: string;
  address: string;
  pinCode?: string | null;
  landmark?: string | null;
  coordinates?: { lat: number; lng: number } | null;
  accessNotes?: string | null;
  serviceNotes?: string | null;
  hasParkingPermission: boolean;
  hasWater: boolean;
  hasPower: boolean;
  accessUncertain: boolean;
  enRouteAtIso?: string | null;
  actualStartIso?: string | null;
  checklist: ChecklistItem[];
  issues: VisitIssue[];
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod | null;
  serverNow: string;
}

/** Safe redacted summary used in schedule, history, and after completion. */
export interface JobSummary {
  id: string;
  redacted?: true;
  bookingDate: string;
  slotMinutes: number;
  timeLabel: string;
  serviceName: string;
  vehicleCategory: VehicleCategoryKey;
  locality: string;
  durationMinutes: number;
  pricePaise: number;
  amountInr: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod | null;
  hasOpenIssue: boolean;
  completedAtIso?: string | null;
  actualStartIso?: string | null;
  serverNow: string;
}

export interface PaymentReportItem {
  id: string;
  bookingId: string;
  serviceName: string;
  locality: string;
  bookingDate: string;
  method: PaymentMethod;
  amountPaise: number;
  amountInr: number;
  note?: string | null;
  status: 'PENDING_REVIEW' | 'CONFIRMED' | 'SUPERSEDED';
  createdAtIso: string;
}

export interface WorkerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  roleLabel: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string | null;
  shiftStartMinutes: number;
  shiftEndMinutes: number;
  shiftLabel: string;
  active: boolean;
  serviceAreas: { id: string; name: string }[];
  leaves: { id: string; startDate: string; endDate: string; reason: string }[];
  joinedDate: string;
  serverNow: string;
  todayIst: string;
}

export interface WorkerNotification {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  severity: 'info' | 'warning' | 'error' | 'success';
  read: boolean;
  bookingId?: string | null;
  timestampIso: string;
}
