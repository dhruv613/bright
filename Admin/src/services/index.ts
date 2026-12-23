import { API_CONFIG } from './apiClient';
import { httpService } from './httpService';
import { mockService } from './mockStore';

// Live mode (default) connects to FastAPI + PostgreSQL. Mock mode ONLY when VITE_USE_MOCKS=true.
export const adminService = API_CONFIG.useMocks ? (mockService as unknown as typeof httpService) : httpService;

export { authService } from './httpService';
export type { AuthResponse, AuthUser } from './httpService';
export type { CreateBookingInput } from './mockStore';
export { API_CONFIG, ApiError, apiRequest, setCsrfToken, setUnauthorizedHandler } from './apiClient';
