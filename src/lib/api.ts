/**
 * Fetch wrapper tipis untuk API milik Worker sendiri (`/api/*`).
 *
 * - Selalu mengirim cookie sesi (`credentials: 'include'`).
 * - Membaca envelope `{ ok, data }` / `{ ok, error }` secara seragam.
 * - Melempar `ApiError` yang membawa status HTTP, kode error, detail, dan
 *   `Retry-After` (untuk 429) supaya UI bisa menampilkan pesan yang tepat.
 */

export const AUTH_EXPIRED_EVENT = 'snyder:auth-expired';

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'NETWORK_ERROR'
  | 'UNKNOWN';

export interface ApiErrorOptions {
  status?: number;
  code?: ApiErrorCode | string;
  details?: unknown;
  retryAfterSeconds?: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | string;
  readonly details?: unknown;
  readonly retryAfterSeconds?: number;

  constructor(message: string, options: ApiErrorOptions = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status ?? 0;
    this.code = options.code ?? 'UNKNOWN';
    this.details = options.details;
    this.retryAfterSeconds = options.retryAfterSeconds;
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  get isUnauthorized(): boolean {
    return this.status === 401 || this.code === 'UNAUTHORIZED';
  }

  get isForbidden(): boolean {
    return this.status === 403 || this.code === 'FORBIDDEN';
  }

  get isRateLimited(): boolean {
    return this.status === 429 || this.code === 'RATE_LIMITED';
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  headers?: HeadersInit;
}

function defaultMessage(status: number): string {
  if (status === 400) return 'Permintaan tidak valid.';
  if (status === 401) return 'Sesi berakhir. Silakan masuk kembali.';
  if (status === 403) return 'Kamu tidak punya izin untuk aksi ini.';
  if (status === 404) return 'Data tidak ditemukan.';
  if (status === 409) return 'Data sudah ada.';
  if (status === 429) return 'Terlalu banyak permintaan. Coba lagi sebentar.';
  if (status >= 500) return 'Server sedang bermasalah. Coba lagi nanti.';
  return `Permintaan gagal (HTTP ${status}).`;
}

function toApiPath(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith('/api/') || path === '/api') return path;
  return `/api${path.startsWith('/') ? path : `/${path}`}`;
}

function readFailure(payload: unknown): { code?: string; message?: string; details?: unknown } {
  if (!payload || typeof payload !== 'object') return {};
  const record = payload as Record<string, unknown>;
  const error = record.error;
  if (!error || typeof error !== 'object') {
    return typeof record.message === 'string' ? { message: record.message } : {};
  }
  const err = error as Record<string, unknown>;
  return {
    code: typeof err.code === 'string' ? err.code : undefined,
    message: typeof err.message === 'string' ? err.message : undefined,
    details: err.details,
  };
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const url = toApiPath(path);
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      credentials: 'include',
      cache: 'no-store',
      signal: options.signal,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internet.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  const rawText = await response.text().catch(() => '');
  let payload: unknown = null;
  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const failure = readFailure(payload);
    const retryAfterHeader = response.headers.get('Retry-After');
    const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;
    const error = new ApiError(failure.message || defaultMessage(response.status), {
      status: response.status,
      code: failure.code,
      details: failure.details,
      retryAfterSeconds:
        retryAfterSeconds !== undefined && Number.isFinite(retryAfterSeconds)
          ? retryAfterSeconds
          : undefined,
    });

    // Sesi kedaluwarsa di tengah pemakaian: beri tahu AuthProvider tanpa
    // memicu loop refetch pada endpoint auth itu sendiri.
    if (
      response.status === 401 &&
      typeof window !== 'undefined' &&
      !url.endsWith('/auth/me') &&
      !url.endsWith('/auth/login') &&
      !url.endsWith('/auth/register')
    ) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    throw error;
  }

  if (
    payload &&
    typeof payload === 'object' &&
    'ok' in payload &&
    (payload as { ok?: unknown }).ok === true &&
    'data' in payload
  ) {
    return (payload as { data: T }).data;
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => apiRequest<T>(path, { signal }),
  post: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
};

/** Pesan ramah untuk error API, termasuk saran tunggu saat kena rate limit. */
export function getApiErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    if (error.isRateLimited) {
      const wait = error.retryAfterSeconds
        ? ` Coba lagi dalam ${error.retryAfterSeconds} detik.`
        : ' Coba lagi sebentar.';
      return `${error.message}${wait}`;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return 'Terjadi kesalahan yang tidak diketahui.';
}
