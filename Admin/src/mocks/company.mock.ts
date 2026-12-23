import type { AdminUser, CompanySettings } from '@/types';

export const INITIAL_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'BRIGHT Door Step Car Wash',
  city: 'Mehsana',
  state: 'Gujarat',
  phone: '+91 91574 90456',
  whatsapp: '+91 91574 90456',
  instagram: '@bright_car_07',
  email: 'operations@brightcarwash.demo',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  operatingStartMinutes: 480, // 08:00 AM
  operatingEndMinutes: 1080, // 06:00 PM
  slotIncrementMinutes: 30,
  advanceNoticeMinutes: 60,
  travelBufferMinutes: 20,
  offerExpiryMinutes: 10,
  singleWorkerOfferMode: true,
  maxAdvanceDays: 14,
};

export const DEMO_ADMIN_USER: AdminUser = {
  name: 'Dev Patel',
  role: 'Operations Admin',
  email: 'admin@brightcarwash.demo',
  phone: '+91 91574 90456',
  avatarInitials: 'DP',
};
