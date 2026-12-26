import { httpService } from './httpService';

export const adminService = httpService;

export { authService } from './httpService';
export type { AuthResponse, AuthUser } from './httpService';
export type { CreateBookingInput } from '@/types';
export { API_CONFIG, ApiError, apiRequest, setCsrfToken, setUnauthorizedHandler } from './apiClient';
