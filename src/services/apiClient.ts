export interface ApiSuccessEnvelope<T> {
  ok: true;
  message?: string;
  data: T;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
const API_BASE = rawBase ? `${rawBase.replace(/\/$/, '')}/api/v1` : '/api/v1';

// In-memory access token only (never persisted to localStorage/sessionStorage)
let inMemoryAccessToken: string | null = null;
let activeSchoolIdHeader: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function setAuthAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAuthAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setActiveApiSchoolId(schoolId: string | null): void {
  activeSchoolIdHeader = schoolId;
}

export function setOnUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedCallback = handler;
}

async function performSilentRefresh(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (!response.ok) return null;
      const json = (await response.json()) as ApiSuccessEnvelope<{ accessToken: string }>;
      if (json?.ok && json.data?.accessToken) {
        inMemoryAccessToken = json.data.accessToken;
        return json.data.accessToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  schoolId?: string | null;
  skipAuthRefresh?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T = unknown>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiSuccessEnvelope<T>> {
  const {
    method = 'GET',
    body,
    headers = {},
    schoolId,
    skipAuthRefresh = false,
    signal,
  } = options;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const execute = async (token: string | null): Promise<Response> => {
    const reqHeaders: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
      ...headers,
    };

    if (!isFormData && body !== undefined) {
      reqHeaders['Content-Type'] = 'application/json';
    }
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`;
    }

    const effectiveSchoolId = schoolId !== undefined ? schoolId : activeSchoolIdHeader;
    if (effectiveSchoolId) {
      reqHeaders['X-School-Id'] = effectiveSchoolId;
    }

    return fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, {
      method,
      credentials: 'include',
      headers: reqHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
      signal,
    });
  };

  let res = await execute(inMemoryAccessToken);

  if (res.status === 401 && !skipAuthRefresh) {
    const renewedToken = await performSilentRefresh();
    if (renewedToken) {
      res = await execute(renewedToken);
    } else if (onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
  }

  let parsed: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    parsed = await res.json().catch(() => null);
  }

  if (!res.ok) {
    const errBody = parsed as
      | Partial<ApiErrorEnvelope>
      | { ok?: false; code?: string; message?: string; details?: unknown }
      | null;
    const code =
      errBody && 'error' in errBody && errBody.error?.code
        ? errBody.error.code
        : errBody && 'code' in errBody && errBody.code
        ? errBody.code
        : `HTTP_${res.status}`;
    const message =
      errBody && 'error' in errBody && errBody.error?.message
        ? errBody.error.message
        : errBody && 'message' in errBody && errBody.message
        ? errBody.message
        : res.status === 503
        ? 'Database service is temporarily unavailable. Please verify server configuration.'
        : `Request failed with status ${res.status}`;
    const details =
      errBody && 'error' in errBody
        ? errBody.error?.details
        : errBody && 'details' in errBody
        ? errBody.details
        : undefined;
    throw new ApiClientError(res.status, code, message, details);
  }

  return parsed as ApiSuccessEnvelope<T>;
}

export const apiClient = {
  get<T = unknown>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) {
    return apiRequest<T>(path, { ...options, method: 'GET' });
  },
  post<T = unknown>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) {
    return apiRequest<T>(path, { ...options, method: 'POST', body });
  },
  put<T = unknown>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) {
    return apiRequest<T>(path, { ...options, method: 'PUT', body });
  },
  patch<T = unknown>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) {
    return apiRequest<T>(path, { ...options, method: 'PATCH', body });
  },
  delete<T = unknown>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) {
    return apiRequest<T>(path, { ...options, method: 'DELETE' });
  },
};
