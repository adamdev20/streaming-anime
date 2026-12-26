/**
 * Client terpusat untuk stream-scraper-api.
 * Semua path API, proxy media, validasi ID, dan error envelope ditangani di sini.
 */

export type StreamSource = 'anime' | 'donghua';
export type StreamProviderId = 'otakudesu' | 'donghive';

const DEFAULT_STREAM_API_BASE_URL = 'https://api.adamsnyder.my.id';

function resolveStreamApiBaseUrl(): string {
  const env = import.meta.env as ImportMetaEnv & Record<string, string | undefined>;
  const candidates = [
    env.VITE_SNYDER_API_BASE_URL,
    env.VITE_STREAM_API_URL,
    DEFAULT_STREAM_API_BASE_URL,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim().replace(/\/+$/, '');
    }
  }

  return DEFAULT_STREAM_API_BASE_URL;
}

/** Satu-satunya sumber base URL upstream katalog/media. */
export const SNYDER_API_BASE_URL = resolveStreamApiBaseUrl();
export const STREAM_API_BASE_URL = SNYDER_API_BASE_URL;

/** Dokumentasi API publik: selalu domain utama, tidak ikut env. */
export const API_DOCS_URL = DEFAULT_STREAM_API_BASE_URL;

function resolveStreamApiKey(): string {
  const env = import.meta.env as ImportMetaEnv & Record<string, string | undefined>;
  const raw = env.VITE_STREAM_API_KEY ?? '';
  return typeof raw === 'string' ? raw.trim() : '';
}

/** API key opsional untuk kuota lebih tinggi; kosong = mode anonim. */
export const STREAM_API_KEY = resolveStreamApiKey();

export const STREAM_API_PROVIDERS_PATH = '/api/stream/providers';

export interface StreamMeta {
  cached: boolean;
  stale: boolean;
  staleReason: string | null;
  cacheTtl: number | null;
  fetchedAt: string | null;
  provider?: string;
  action?: string;
  timestamp?: string;
  [key: string]: unknown;
}

export interface StreamErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface StreamLegacyFields {
  pagination?: unknown;
  query?: string;
  genreId?: string;
}

export interface StreamEnvelope<T> {
  ok: boolean;
  status: boolean;
  source: string | null;
  data: T;
  error: StreamErrorPayload | null;
  meta: StreamMeta;
  legacy: StreamLegacyFields;
  pagination?: unknown;
  query?: string;
  genreId?: string;
}

export interface StreamProviderInfo {
  id: string;
  name: string;
  description?: string;
  aliases: string[];
  baseUrl?: string;
  actions: string[];
}

export interface StreamRequestOptions {
  signal?: AbortSignal;
  cache?: RequestCache;
}

export class StreamApiError extends Error {
  readonly code: string;
  readonly httpStatus: number;
  readonly details?: Record<string, unknown>;
  readonly meta?: StreamMeta;

  constructor(
    code: string,
    message: string,
    options: {
      httpStatus?: number;
      details?: Record<string, unknown>;
      meta?: StreamMeta;
    } = {}
  ) {
    super(message);
    this.name = 'StreamApiError';
    this.code = code;
    this.httpStatus = options.httpStatus ?? 0;
    this.details = options.details;
    this.meta = options.meta;
    Object.setPrototypeOf(this, StreamApiError.prototype);
  }
}

export function isStreamApiError(error: unknown): error is StreamApiError {
  return error instanceof StreamApiError;
}

const FRIENDLY_ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Permintaan tidak valid. Periksa kembali parameter yang dikirim.',
  FORBIDDEN_HOST:
    'Sumber media ini belum diizinkan oleh proxy API. Tambahkan host CDN terkait ke ALLOWLIST_HOSTS di Worker.',
  UPSTREAM_BLOCKED:
    'Sumber sedang memblokir permintaan. Coba beberapa saat lagi atau pilih server lain.',
  UPSTREAM_TIMEOUT: 'Sumber terlalu lama merespons. Coba lagi atau ganti ke server lain.',
  UPSTREAM_RATE_LIMITED: 'Sumber membatasi jumlah permintaan. Tunggu sebentar lalu coba lagi.',
  RATE_LIMITED: 'Terlalu banyak permintaan ke API. Tunggu sebentar lalu coba lagi.',
  INVALID_API_KEY: 'API key tidak valid atau kedaluwarsa. Periksa konfigurasi VITE_STREAM_API_KEY.',
  API_KEY_REQUIRED: 'API ini mewajibkan API key. Set VITE_STREAM_API_KEY di environment frontend.',
  PARSE_FAILED:
    'Gagal membaca data dari sumber. Format halaman sumber mungkin berubah, coba lagi nanti.',
  UPSTREAM_ERROR: 'Terjadi gangguan saat mengambil data dari sumber. Coba lagi beberapa saat lagi.',
  NONCE_FAILED: 'Sesi server sumber kedaluwarsa atau gagal dibuat. Coba muat ulang episode.',
  UPSTREAM_NOT_FOUND: 'Data tidak ditemukan di sumber.',
  ENDPOINT_NOT_FOUND: 'Endpoint API tidak ditemukan.',
  PROVIDER_NOT_FOUND: 'Provider API tidak ditemukan.',
  ACTION_NOT_SUPPORTED: 'Aksi ini tidak didukung oleh provider tersebut.',
};

export function getFriendlyErrorMessage(error: unknown): string {
  if (error instanceof StreamApiError) {
    const base = FRIENDLY_ERROR_MESSAGES[error.code];
    if (base) {
      if (error.code === 'FORBIDDEN_HOST') {
        const host = error.details?.hostname;
        if (typeof host === 'string' && host) {
          return `${base} (host: ${host})`;
        }
      }
      return base;
    }
    return error.message || 'Terjadi kesalahan saat memuat data.';
  }

  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return 'Permintaan dibatalkan karena terlalu lama. Coba lagi.';
    }
    if (error instanceof TypeError) {
      return 'Tidak dapat terhubung ke API. Periksa koneksi internet lalu coba lagi.';
    }
    return error.message || 'Terjadi kesalahan yang tidak diketahui.';
  }

  return 'Terjadi kesalahan yang tidak diketahui.';
}

/**
 * Ubah URL remote menjadi URL proxy API agar poster/iframe/stream tidak terkena
 * CORS, hotlink protection, atau X-Frame-Options/CSP.
 */
export function toProxyUrl(url?: string | null, referer?: string | null): string {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  if (/^(?:data|blob|javascript|about|mailto|tel):/i.test(raw)) return raw;
  if (raw.startsWith('/proxy?') || raw.startsWith(`${STREAM_API_BASE_URL}/proxy?`)) {
    return raw;
  }

  let normalized = raw;
  if (normalized.startsWith('//')) normalized = `https:${normalized}`;
  // Halaman HTTPS tidak boleh memuat mixed content HTTP.
  normalized = normalized.replace(/^http:\/\//i, 'https://');

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return raw;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return raw;
  }

  const params = new URLSearchParams({ url: parsed.toString() });
  const cleanReferer = String(referer ?? '').trim();
  if (cleanReferer) params.set('referer', cleanReferer);

  return `${STREAM_API_BASE_URL}/proxy?${params.toString()}`;
}

/**
 * Tolak path traversal / karakter kontrol sebelum request dikirim.
 * Mengembalikan ID yang sudah di-trim dan dibersihkan dari slash tepi.
 */
export function assertSafeId(value: string, label = 'id'): string {
  const raw = String(value ?? '').trim();
  if (!raw) {
    throw new StreamApiError('VALIDATION_ERROR', `Parameter "${label}" wajib diisi.`);
  }

  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // Biarkan raw dipakai jika bukan URL-encoded valid.
  }

  for (const candidate of [raw, decoded]) {
    if (
      candidate.includes('..') ||
      candidate.includes('\\') ||
      // biome-ignore lint/suspicious/noControlCharactersInRegex: menolak karakter kontrol adalah tujuan validasi ini.
      /[\u0000-\u001f\u007f]/.test(candidate)
    ) {
      throw new StreamApiError(
        'VALIDATION_ERROR',
        `Parameter "${label}" tidak valid: path traversal ditolak.`
      );
    }
  }

  const cleaned = raw.replace(/^\/+|\/+$/g, '');
  if (!cleaned) {
    throw new StreamApiError('VALIDATION_ERROR', `Parameter "${label}" wajib diisi.`);
  }
  return cleaned;
}

export function resolveProviderId(
  sourceOrProvider: StreamSource | StreamProviderId | string
): StreamProviderId {
  const key = String(sourceOrProvider ?? '')
    .trim()
    .toLowerCase();
  if (key === 'otakudesu' || key === 'anime') return 'otakudesu';
  if (key === 'donghive' || key === 'donghua') return 'donghive';
  throw new StreamApiError('VALIDATION_ERROR', `Provider "${sourceOrProvider}" tidak dikenal.`);
}

export function buildStreamUrl(
  provider: StreamSource | StreamProviderId | string,
  action: string,
  params: Record<string, string | number | null | undefined> = {}
): string {
  const providerId = resolveProviderId(provider);
  const base = `${STREAM_API_BASE_URL}/api/stream/${encodeURIComponent(
    providerId
  )}/${encodeURIComponent(action)}`;
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }

  const qs = search.toString();
  return qs ? `${base}?${qs}` : base;
}

function normalizeMeta(raw: unknown): StreamMeta {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cacheTtl = source.cacheTtl;
  const parsedTtl =
    typeof cacheTtl === 'number'
      ? cacheTtl
      : typeof cacheTtl === 'string' && cacheTtl.trim() !== '' && Number.isFinite(Number(cacheTtl))
        ? Number(cacheTtl)
        : null;

  return {
    ...source,
    cached: Boolean(source.cached),
    stale: Boolean(source.stale),
    staleReason: typeof source.staleReason === 'string' ? source.staleReason : null,
    cacheTtl: parsedTtl,
    fetchedAt: typeof source.fetchedAt === 'string' ? source.fetchedAt : null,
    ...(typeof source.provider === 'string' ? { provider: source.provider } : {}),
    ...(typeof source.action === 'string' ? { action: source.action } : {}),
    ...(typeof source.timestamp === 'string' ? { timestamp: source.timestamp } : {}),
  };
}

function extractLegacyFields(payload: Record<string, unknown>, data: unknown): StreamLegacyFields {
  const legacy =
    payload.legacy && typeof payload.legacy === 'object'
      ? (payload.legacy as Record<string, unknown>)
      : {};
  const dataRecord =
    data && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};

  const pagination = payload.pagination ?? legacy.pagination ?? dataRecord.pagination ?? undefined;
  const queryRaw = payload.query ?? legacy.query ?? dataRecord.query;
  const genreIdRaw = payload.genreId ?? legacy.genreId ?? dataRecord.genreId;

  return {
    ...(pagination !== undefined ? { pagination } : {}),
    ...(typeof queryRaw === 'string' ? { query: queryRaw } : {}),
    ...(typeof genreIdRaw === 'string' ? { genreId: genreIdRaw } : {}),
  };
}

function statusToErrorCode(status: number): string {
  if (status === 400) return 'VALIDATION_ERROR';
  if (status === 401) return 'API_KEY_REQUIRED';
  if (status === 403) return 'FORBIDDEN_HOST';
  if (status === 404) return 'ENDPOINT_NOT_FOUND';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 504) return 'UPSTREAM_TIMEOUT';
  if (status >= 500) return 'UPSTREAM_ERROR';
  return 'REQUEST_ERROR';
}

function buildErrorFromPayload(
  payload: Record<string, unknown> | null,
  httpStatus: number
): StreamApiError {
  const errorRecord =
    payload?.error && typeof payload.error === 'object'
      ? (payload.error as Record<string, unknown>)
      : null;
  const code =
    typeof errorRecord?.code === 'string' && errorRecord.code
      ? errorRecord.code
      : statusToErrorCode(httpStatus);
  const message =
    (typeof errorRecord?.message === 'string' && errorRecord.message) ||
    (typeof payload?.message === 'string' && payload.message) ||
    `Permintaan API gagal (HTTP ${httpStatus}).`;
  const details =
    errorRecord?.details && typeof errorRecord.details === 'object'
      ? (errorRecord.details as Record<string, unknown>)
      : undefined;

  return new StreamApiError(code, message, {
    httpStatus,
    details,
    meta: payload?.meta ? normalizeMeta(payload.meta) : undefined,
  });
}

async function readEnvelope<T>(
  response: Response,
  fallbackProvider: StreamProviderId
): Promise<StreamEnvelope<T>> {
  const contentType = response.headers.get('content-type') || '';
  const rawText = await response.text().catch(() => '');
  let payload: unknown = null;

  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = null;
    }
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    if (contentType.includes('json')) {
      throw new StreamApiError(
        'PARSE_FAILED',
        `Respons API bukan JSON yang valid (HTTP ${response.status}).`,
        { httpStatus: response.status }
      );
    }
    throw new StreamApiError(
      'UPSTREAM_ERROR',
      `Respons API tidak valid (HTTP ${response.status}).`,
      { httpStatus: response.status }
    );
  }

  const record = payload as Record<string, unknown>;
  const looksLikeEnvelope =
    typeof record.ok === 'boolean' || record.error !== undefined || record.meta !== undefined;

  if (looksLikeEnvelope) {
    const isFailure = record.ok === false || Boolean(record.error) || !response.ok;

    if (isFailure) {
      throw buildErrorFromPayload(record, response.status || 500);
    }

    const data = record.data as T;
    const meta = normalizeMeta(record.meta);
    const legacy = extractLegacyFields(record, data);

    return {
      ok: true,
      status: true,
      source: typeof record.source === 'string' ? record.source : fallbackProvider,
      data,
      error: null,
      meta,
      legacy,
      pagination: legacy.pagination,
      query: legacy.query,
      genreId: legacy.genreId,
    };
  }

  // Fallback untuk respons lama (non-envelope).
  const statusCode = typeof record.statusCode === 'number' ? record.statusCode : response.status;
  const legacyFailure =
    !response.ok ||
    statusCode >= 400 ||
    (typeof record.status === 'string' && record.status.toLowerCase() === 'error');

  if (legacyFailure) {
    throw buildErrorFromPayload(record, statusCode || 500);
  }

  const data = (record.data !== undefined ? record.data : record) as T;
  const meta = normalizeMeta({});
  const legacy = extractLegacyFields(record, data);

  return {
    ok: true,
    status: true,
    source: fallbackProvider,
    data,
    error: null,
    meta,
    legacy,
    pagination: legacy.pagination,
    query: legacy.query,
    genreId: legacy.genreId,
  };
}

const REQUEST_TIMEOUT_MS = 30000;
const inFlightEnvelopes = new Map<string, Promise<StreamEnvelope<unknown>>>();

async function fetchAndReadEnvelope<T>(
  url: string,
  providerId: StreamProviderId,
  options: StreamRequestOptions,
  isServerAction: boolean
): Promise<StreamEnvelope<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: STREAM_API_KEY
        ? { Accept: 'application/json', 'X-API-Key': STREAM_API_KEY }
        : { Accept: 'application/json' },
      // Hasil resolve server mengandung nonce/session sementara: jangan di-cache.
      cache: options.cache ?? (isServerAction ? 'no-store' : 'default'),
      signal: controller.signal,
    });
    return await readEnvelope<T>(response, providerId);
  } catch (error) {
    if (error instanceof StreamApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new StreamApiError(
        'UPSTREAM_TIMEOUT',
        'Permintaan ke API dibatalkan atau terlalu lama.'
      );
    }
    throw new StreamApiError(
      'UPSTREAM_ERROR',
      'Gagal terhubung ke API stream. Periksa koneksi internet.',
      { httpStatus: 0 }
    );
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function requestStreamEnvelope<T>(
  provider: StreamSource | StreamProviderId | string,
  action: string,
  params: Record<string, string | number | null | undefined> = {},
  options: StreamRequestOptions = {}
): Promise<StreamEnvelope<T>> {
  const providerId = resolveProviderId(provider);
  const url = buildStreamUrl(providerId, action, params);
  const isServerAction = action === 'server';

  // Gabungkan request identik yang berjalan bersamaan (mis. detail yang dimuat
  // PlayerPage dan DetailPage sekaligus) agar hanya satu request jaringan.
  if (isServerAction || options.signal) {
    return fetchAndReadEnvelope<T>(url, providerId, options, isServerAction);
  }

  const pending = inFlightEnvelopes.get(url);
  if (pending) return pending as Promise<StreamEnvelope<T>>;

  const job = fetchAndReadEnvelope<T>(url, providerId, options, isServerAction).finally(() => {
    inFlightEnvelopes.delete(url);
  });
  inFlightEnvelopes.set(url, job as Promise<StreamEnvelope<unknown>>);
  return job;
}

export async function fetchStreamProviders(): Promise<{
  providers: StreamProviderInfo[];
  count: number;
  meta: StreamMeta;
}> {
  let response: Response;
  try {
    response = await fetch(`${STREAM_API_BASE_URL}${STREAM_API_PROVIDERS_PATH}`, {
      method: 'GET',
      headers: STREAM_API_KEY
        ? { Accept: 'application/json', 'X-API-Key': STREAM_API_KEY }
        : { Accept: 'application/json' },
      cache: 'default',
    });
  } catch {
    throw new StreamApiError(
      'UPSTREAM_ERROR',
      'Gagal terhubung ke API stream. Periksa koneksi internet.',
      { httpStatus: 0 }
    );
  }

  const envelope = await readEnvelope<{
    providers?: StreamProviderInfo[];
    count?: number;
  }>(response, 'otakudesu');

  const providers = Array.isArray(envelope.data?.providers) ? envelope.data.providers : [];

  return {
    providers,
    count: typeof envelope.data?.count === 'number' ? envelope.data.count : providers.length,
    meta: envelope.meta,
  };
}
