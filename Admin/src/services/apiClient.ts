// Live FastAPI integration client (defaults to live HTTP; mock mode only if VITE_USE_MOCKS=true).

export const API_CONFIG = {
  useMocks: import.meta.env.VITE_USE_MOCKS === 'true',
  baseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api',
};

let inMemoryCsrfToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export const setCsrfToken = (token: string | null) => {
  inMemoryCsrfToken = token;
};

export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  unauthorizedHandler = handler;
};

const readCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
};

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const csrf = inMemoryCsrfToken ?? readCookie('bright_csrf');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (isMutation && csrf) {
    headers['X-CSRF-Token'] = csrf;
  }

  const response = await fetch(`${API_CONFIG.baseUrl}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (response.status === 401 && !path.startsWith('/auth/login') && unauthorizedHandler) {
    unauthorizedHandler();
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code: string | undefined;
    try {
      const payload = (await response.json()) as {
        detail?: string | { message?: string; code?: string };
        message?: string;
        code?: string;
      };
      if (typeof payload.detail === 'object' && payload.detail !== null) {
        message = payload.detail.message ?? message;
        code = payload.detail.code;
      } else {
        message = payload.detail ?? payload.message ?? message;
        code = payload.code;
      }
    } catch {
      // ignore non-JSON body
    }
    throw new ApiError(message, response.status, code);
  }

  return (await response.json()) as T;
}

export async function apiDownloadCsv(path: string, fallbackFilename: string): Promise<void> {
  const response = await fetch(`${API_CONFIG.baseUrl}${path}`, {
    credentials: 'include',
  });
  if (response.status === 401 && unauthorizedHandler) {
    unauthorizedHandler();
  }
  if (!response.ok) {
    throw new ApiError(`Export failed (${response.status})`, response.status);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fallbackFilename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
