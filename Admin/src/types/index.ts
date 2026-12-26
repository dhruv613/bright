export type VehicleCategoryKey = 'hatchback' | 'sedan' | 'suv_muv';

export type BookingStatus =
  | 'REQUESTED'
  | 'OFFERED'
  | 'CONFIRMED'
  | 'EN_ROUTE'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type OfferOutcome =
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'TIMED_OUT'
  | 'WITHDRAWN'
  | 'TAKEN_BY_OTHER';

export type PaymentStatus = 'UNPAID' | 'PENDING_REVIEW' | 'PAID';

export type PaymentMethod = 'CASH' | 'UPI';

export interface OfferAttempt {
  id: string;
  roundId?: string;
  workerId: string;
  workerName?: string;
  sentAtIso: string;
  expiresAtIso: string;
  respondedAtIso?: string;
  outcome: OfferOutcome;
  reason?: string;
}

export interface RoundRecipient {
  invitationId: string;
  workerId: string;
  workerName: string;
  outcome: OfferOutcome;
  respondedAtIso?: string;
  reason?: string;
}

export interface ActiveDispatchRound {
  id: string;
  roundNumber: number;
  status: string;
  sentAtIso: string;
  expiresAtIso: string;
  recipientCount: number;
  pendingCount: number;
  declinedCount: number;
  recipients: RoundRecipient[];
}

export interface ChecklistItem {
  id: string;
  itemKey: string;
  label: string;
  completed: boolean;
  completedAtIso?: string;
}

export interface RescheduleRequestSummary {
  id: string;
  requestedDate: string;
  requestedSlotMinutes: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedBy: string;
  createdAtIso: string;
}

export interface EligibilityPreviewWorker {
  workerId: string;
  name: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string | null;
  shiftStartMinutes: number;
  shiftEndMinutes: number;
  active: boolean;
  eligible: boolean;
  code: string;
  reason: string;
}

export interface EligibilityPreviewResponse {
  bookingId: string;
  serviceAreaId: string;
  locality: string;
  eligibleCount: number;
  workers: EligibilityPreviewWorker[];
}

export interface BookingEvent {
  id: string;
  timestampIso: string;
  actor: string;
  action: string;
  detail?: string;
  tone?: 'neutral' | 'gold' | 'info' | 'success' | 'warning' | 'error';
}

export interface ActiveOffer {
  id: string;
  workerId: string;
  sentAtIso: string;
  expiresAtIso: string;
}

export interface BookingIssue {
  id: string;
  type: 'NO_ACCESS' | 'CUSTOMER_ABSENT' | 'WEATHER' | 'MISSING_UTILITIES' | 'OTHER';
  note: string;
  reportedAtIso: string;
  reportedByWorkerId?: string;
  resolved: boolean;
}

export interface Booking {
  id: string;
  bookingDate: string; // YYYY-MM-DD (IST)
  slotMinutes: number; // minutes from midnight IST (e.g. 600 = 10:00 AM)
  customerName: string;
  customerPhone: string;
  vehicleModel: string;
  vehicleCategory: VehicleCategoryKey;
  serviceId: string;
  serviceName: string;
  serviceInclusions: string[];
  durationMinutes: number;
  amountInr: number;
  pricePaise: number;
  address: string;
  locality: string;
  landmark?: string;
  coordinates?: { lat: number; lng: number };
  accessNotes?: string;
  hasParkingPermission: boolean;
  hasWater: boolean;
  hasPower: boolean;
  accessUncertain: boolean;
  status: BookingStatus;
  needsReassignment?: boolean;
  assignedWorkerId: string | null;
  actualWorkerId: string | null;
  activeRound?: ActiveDispatchRound | null;
  activeOffer?: ActiveOffer | null;
  attempts: OfferAttempt[];
  events: BookingEvent[];
  checklistItems?: ChecklistItem[];
  rescheduleRequests?: RescheduleRequestSummary[];
  issueReport?: BookingIssue | null;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paidAtIso?: string;
  paidDateIst?: string; // YYYY-MM-DD
  collectorWorkerId?: string | null;
  paymentReportedByWorkerId?: string | null;
  paymentNote?: string;
  createdAtIso: string;
  createdDateIst: string;
  actualStartIso?: string;
  completedAtIso?: string;
  completedDateIst?: string;
  cancelledAtIso?: string;
  cancelledDateIst?: string;
  cancelReason?: string;
  source: 'WEBSITE' | 'PHONE_MANUAL' | 'WHATSAPP_ENQUIRY';
}

export interface WorkerLeave {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason: string;
}

export interface Worker {
  id: string;
  name: string;
  email?: string;
  phone: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string | null;
  shiftStartMinutes: number;
  shiftEndMinutes: number;
  active: boolean;
  approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  serviceAreas: string[];
  leaves: WorkerLeave[];
  joinedDate: string;
  roleLabel: string;
}

export interface WashPackage {
  id: string;
  name: string;
  description: string;
  inclusions: string[];
  durationMinutes: number;
  prices: Record<VehicleCategoryKey, number>;
  active: boolean;
  badge?: string;
}

export interface VehicleCategory {
  key: VehicleCategoryKey;
  label: string;
  description: string;
  sampleModels: string[];
  active: boolean;
}

export interface ServiceArea {
  id: string;
  name: string;
  zoneLabel: string;
  travelBufferMinutes: number;
  active: boolean;
  notes?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'DISPATCH' | 'PAYMENT' | 'ISSUE' | 'WORKER' | 'SYSTEM';
  timestampIso: string;
  read: boolean;
  bookingId?: string;
  severity: 'info' | 'warning' | 'error' | 'success';
}

export interface CompanySettings {
  companyName: string;
  city: string;
  state: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  email: string;
  currency: 'INR';
  timezone: 'Asia/Kolkata';
  operatingStartMinutes: number;
  operatingEndMinutes: number;
  slotIncrementMinutes: number;
  advanceNoticeMinutes: number;
  travelBufferMinutes: number;
  offerExpiryMinutes: number;
  singleWorkerOfferMode: boolean;
  dispatchMode?: 'GROUP_BROADCAST' | 'SINGLE_TARGET';
  maxAdvanceDays: number;
}

export interface CustomerSummary {
  key: string;
  name: string;
  phone: string;
  localities: string[];
  vehicles: { model: string; category: VehicleCategoryKey }[];
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalCompletedValue: number;
  totalPaid: number;
  outstandingAmount: number;
  lastVisitDate: string;
  bookingIds: string[];
}

export interface DailyReportData {
  date: string;
  operations: {
    newRequests: number;
    scheduledVisits: number;
    openJobs: number;
    cancellations: number;
    completedJobs: number;
  };
  money: {
    completedServiceValue: number;
    cashReceived: number;
    upiReceived: number;
    totalCollected: number;
    outstandingAsOfEnd: number;
  };
  completedBookings: Booking[];
  collectionBookings: Booking[];
  scheduledBookings: Booking[];
  outstandingBookings: Booking[];
  cancelledBookings: Booking[];
}

export interface WorkerOfferMetrics {
  workerId: string;
  workerName: string;
  active: boolean;
  offered: number;
  accepted: number;
  declined: number;
  timedOut: number;
  withdrawn: number;
  takenByOther?: number;
  pending: number;
  acceptanceRate: number | null; // null => show "—" for zero denominator
}

export interface WorkerDeliveryMetrics {
  workerId: string;
  workerName: string;
  active: boolean;
  jobsFinished: number;
  avgMinutesPerWash: number | null;
  completedValue: number;
  paymentCollected: number;
}

export interface ServiceRevenueMetric {
  serviceId: string;
  serviceName: string;
  bookingsCount: number;
  completedCount: number;
  completedValue: number;
  sharePercent: number;
}

export interface MonthlyReportData {
  month: string; // YYYY-MM
  totalBookings: number;
  completedJobs: number;
  cancelledJobs: number;
  completedValue: number;
  cashCollected: number;
  upiCollected: number;
  totalCollected: number;
  outstandingAmount: number;
  workerOffers: WorkerOfferMetrics[];
  workerDelivery: WorkerDeliveryMetrics[];
  serviceRevenue: ServiceRevenueMetric[];
}

export interface EligibilityResult {
  eligible: boolean;
  reason: string;
  code: 'OK' | 'INACTIVE' | 'ON_LEAVE' | 'OUTSIDE_SHIFT' | 'OVERLAP' | 'OUTSIDE_AREA';
}

export interface AdminUser {
  name: string;
  role: string;
  email: string;
  phone: string;
  avatarInitials: string;
  avatarUrl?: string | null;
}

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
