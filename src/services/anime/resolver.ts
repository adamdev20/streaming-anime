import { assertSafeId, isStreamApiError } from '@/services/streamClient';
import { fetchStream } from './http';
import { normalizeMediaUrl } from './parse';
import type { AnimeSource } from './types';

const SERVER_RESOLVE_CACHE_TTL_MS = 60 * 1000;
const SERVER_RESOLVE_CACHE_MAX = 200;
const serverResolveCache = new Map<string, { url: string; expiresAt: number }>();
const serverResolveInFlight = new Map<string, Promise<string>>();

function rememberResolvedServer(key: string, url: string): void {
  if (serverResolveCache.size >= SERVER_RESOLVE_CACHE_MAX) {
    const now = Date.now();
    for (const [entryKey, entry] of serverResolveCache) {
      if (entry.expiresAt <= now) serverResolveCache.delete(entryKey);
    }
    while (serverResolveCache.size >= SERVER_RESOLVE_CACHE_MAX) {
      const oldestKey = serverResolveCache.keys().next().value;
      if (oldestKey === undefined) break;
      serverResolveCache.delete(oldestKey);
    }
  }
  serverResolveCache.set(key, {
    url,
    expiresAt: Date.now() + SERVER_RESOLVE_CACHE_TTL_MS,
  });
}

/**
 * Ubah serverId menjadi URL embed yang bisa diputar.
 * Hasilnya di-cache 60 detik dan request bersamaan untuk serverId yang sama
 * digabung. Bila resolve gagal karena sesi/nonce kedaluwarsa, muat ulang
 * episode untuk sesi baru lalu coba sekali lagi.
 */
export async function resolveServerEmbedUrl(
  serverId: string,
  source: AnimeSource,
  directUrl?: string,
  episodeId?: string
): Promise<string> {
  if (directUrl && /^https?:\/\//i.test(directUrl)) {
    return directUrl;
  }

  const safeServerId = assertSafeId(serverId, 'serverId');
  const cacheKey = `${source}:${safeServerId}`;
  const cached = serverResolveCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }
  const pending = serverResolveInFlight.get(cacheKey);
  if (pending) return pending;

  const requestServer = () =>
    fetchStream<Record<string, any>>(source, 'server', { id: safeServerId }, { cache: 'no-store' });

  const job = (async () => {
    let res: Awaited<ReturnType<typeof requestServer>>;
    try {
      res = await requestServer();
    } catch (error) {
      // serverId bersifat sesi sementara: jika resolve gagal (nonce/sesi
      // kedaluwarsa), muat ulang episode untuk sesi baru lalu coba sekali lagi.
      const retryable =
        isStreamApiError(error) &&
        error.code !== 'RATE_LIMITED' &&
        error.code !== 'FORBIDDEN_HOST' &&
        (error.httpStatus === 0 ||
          error.httpStatus === 404 ||
          error.httpStatus >= 500 ||
          error.code === 'NONCE_FAILED');
      if (!retryable || !episodeId) throw error;

      await fetchStream<Record<string, any>>(source, 'episode', {
        id: assertSafeId(episodeId, 'episodeId'),
      }).catch(() => undefined);
      res = await requestServer();
    }

    const data = res.data || {};
    const url = data.url || data.embedUrl || data.streamUrl || data.sourceUrl || '';
    const normalized = typeof url === 'string' ? normalizeMediaUrl(url) : '';
    if (normalized) rememberResolvedServer(cacheKey, normalized);
    return normalized;
  })().finally(() => {
    serverResolveInFlight.delete(cacheKey);
  });

  serverResolveInFlight.set(cacheKey, job);
  return job;
}
