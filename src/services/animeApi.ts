import {
  StreamApiError,
  StreamMeta,
  assertSafeId,
  fetchStreamProviders,
  getFriendlyErrorMessage,
  isStreamApiError,
  requestStreamEnvelope,
  toProxyUrl,
  type StreamProviderInfo,
} from '@/services/streamClient';

export type { StreamMeta, StreamProviderInfo };
export {
  StreamApiError,
  getFriendlyErrorMessage,
  isStreamApiError,
  toProxyUrl,
};

export type AnimeSource = 'anime' | 'donghua';

export interface Pagination {
  currentPage: number | null;
  prevPage: number | null;
  hasPrevPage: boolean;
  nextPage: number | null;
  hasNextPage: boolean;
  totalPages: number | null;
}

export interface AnimeSummary {
  title: string;
  poster: string;
  episodes?: string;
  animeId: string;
  latestReleaseDate?: string;
  releaseDay?: string;
  score?: string;
  status?: string;
  sourceUrl?: string;
}

export interface AnimeDetail {
  title: string;
  poster: string;
  japanese?: string;
  score?: string;
  status?: string;
  studios?: string;
  aired?: string;
  episodes?: string | number;
  synopsis: string;
  synopsisParagraphList: string[];
  genres: { title: string; genreId: string; sourceUrl?: string }[];
  episodeList: { title: string; episodeId: string; sourceUrl?: string }[];
  sourceUrl?: string;
  meta: StreamMeta;
}

export interface StreamServer {
  title: string;
  serverId: string;
  directUrl?: string;
}

export interface StreamQuality {
  title: string;
  serverList: StreamServer[];
}

export interface EpisodeStreamData {
  title: string;
  animeId: string;
  defaultStreamingUrl: string;
  defaultServerId?: string;
  qualities: StreamQuality[];
  prevEpisodeId?: string | null;
  nextEpisodeId?: string | null;
  meta: StreamMeta;
  providerSource: AnimeSource;
  serverResolveError?: string | null;
}

export interface HomeResult {
  ongoing: AnimeSummary[];
  completed: AnimeSummary[];
  meta: StreamMeta;
}

export interface ListResult {
  list: AnimeSummary[];
  pagination: Pagination | null;
  meta: StreamMeta;
  query?: string;
  genreId?: string;
}

export interface SearchResult {
  list: AnimeSummary[];
  pagination: Pagination | null;
  query: string;
  meta: StreamMeta;
}

export interface ScheduleDay {
  day: string;
  animeList: AnimeSummary[];
}

export interface ScheduleResult {
  days: ScheduleDay[];
  meta: StreamMeta;
}

export interface ProvidersResult {
  providers: StreamProviderInfo[];
  count: number;
  meta: StreamMeta;
}

/** Tipe legacy dipertahankan supaya import lama tidak rusak. */
export interface WajikResponse<T> {
  statusCode?: number;
  statusMessage?: string;
  status?: string;
  message?: string;
  data: T;
  pagination?: Pagination;
}

const animeMetaCache = new Map<string, AnimeSummary>();

function providerFor(source: AnimeSource): 'otakudesu' | 'donghive' {
  return source === 'donghua' ? 'donghive' : 'otakudesu';
}

function alternateSource(source: AnimeSource): AnimeSource {
  return source === 'donghua' ? 'anime' : 'donghua';
}

function fetchStream<T>(
  source: AnimeSource,
  action: string,
  params: Record<string, string | number | null | undefined> = {},
  options: { signal?: AbortSignal; cache?: RequestCache } = {}
) {
  return requestStreamEnvelope<T>(providerFor(source), action, params, options);
}

function extractSlugFromHref(href: unknown): string {
  if (typeof href !== 'string' || !href) return '';
  const cleaned = href.split('?')[0].split('#')[0].replace(/\/+$/, '');
  const parts = cleaned.split('/');
  return parts[parts.length - 1] || '';
}

function normalizeTitle(raw: unknown, fallback = 'Untitled'): string {
  const first = String(raw ?? '')
    .split('\t')[0]
    .replace(/\s+/g, ' ')
    .trim();
  return first || fallback;
}

/** Decode entitas HTML dasar yang kadang terbawa dari hasil scraping upstream. */
function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&#0*38;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*34;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'");
}

function normalizeMediaUrl(raw: string): string {
  let url = decodeHtmlEntities(raw).trim();
  if (!url) return '';
  if (url.startsWith('//')) url = `https:${url}`;
  // Halaman HTTPS memblokir gambar HTTP (mixed content).
  url = url.replace(/^http:\/\//i, 'https://');
  return url;
}

function normalizePosterUrl(item: Record<string, any>): string {
  const candidates = [
    item.poster,
    item.thumb,
    item.thumbnail,
    item.image,
    item.img,
    item.cover,
    item.poster_url,
    item.image_url,
    item.thumbnail_url,
  ];

  for (const c of candidates) {
    let url = '';
    if (typeof c === 'string') url = c;
    else if (c && typeof c === 'object') {
      url = String(c.url || c.src || c.large || c.original || '');
    }
    url = url.trim();
    if (!url) continue;
    url = normalizeMediaUrl(url);
    return url;
  }
  return '';
}

function pickSourceUrl(item: Record<string, any>): string | undefined {
  const candidates = [
    item.sourceUrl,
    item.otakudesuUrl,
    item.donghiveUrl,
    item.source_url,
    item.href,
  ];
  const found = candidates.find((value) => typeof value === 'string' && value.trim());
  return typeof found === 'string' ? found : undefined;
}

function normalizeAnimeList(raw: unknown): AnimeSummary[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((rawItem: Record<string, unknown>) => {
      const item = rawItem || {};
      const sourceUrl = pickSourceUrl(item);
      const slug = String(
        item.animeId ||
          item.donghuaId ||
          item.slug ||
          item.id ||
          extractSlugFromHref(sourceUrl) ||
          ''
      );

      const epRaw =
        item.episodes ||
        item.current_episode ||
        item.episode ||
        item.episode_count;

      const dateRaw =
        item.latestReleaseDate ||
        item.newest_release_date ||
        item.last_release_date ||
        item.lastReleaseDate ||
        item.releaseTime;

      const scoreRaw = item.score || item.rating;

      const summary: AnimeSummary = {
        title: normalizeTitle(item.title || item.name, 'Untitled'),
        poster: normalizePosterUrl(item),
        episodes: epRaw
          ? String(epRaw).replace(/^\s*(episode|eps?)\.?\s*/i, '').trim()
          : undefined,
        animeId: slug,
        latestReleaseDate: dateRaw ? String(dateRaw) : undefined,
        releaseDay:
          item.releaseDay || item.release_day
            ? String(item.releaseDay || item.release_day)
            : undefined,
        score: scoreRaw ? String(scoreRaw) : undefined,
        status: item.status ? String(item.status) : undefined,
        sourceUrl,
      };

      if (slug) {
        animeMetaCache.set(slug, summary);
      }

      return summary;
    })
    .filter((item) => Boolean(item.animeId));
}

function extractSynopsisParagraphs(rawSynopsis: unknown): string[] {
  if (typeof rawSynopsis === 'string') {
    const trimmed = rawSynopsis.trim();
    if (!trimmed) return [];
    return trimmed
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }

  if (!rawSynopsis || typeof rawSynopsis !== 'object') return [];

  const record = rawSynopsis as Record<string, unknown>;
  // Format baru: synopsis.paragraphList.
  if (Array.isArray(record.paragraphList)) {
    return record.paragraphList
      .map((p) => String(p ?? '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }

  // Fallback format lama: synopsis.paragraphs / synopsis sebagai array.
  if (Array.isArray(record.paragraphs)) {
    return record.paragraphs
      .map((p) => String(p ?? '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }

  return [];
}

function extractSynopsis(rawSynopsis: unknown): string {
  return extractSynopsisParagraphs(rawSynopsis).join('\n\n');
}

function normalizePagination(raw: unknown): Pagination | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const toNullableNumber = (value: unknown): number | null => {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  };

  return {
    currentPage: toNullableNumber(p.currentPage),
    prevPage: toNullableNumber(p.prevPage),
    hasPrevPage: Boolean(p.hasPrevPage ?? p.prevPage),
    nextPage: toNullableNumber(p.nextPage),
    hasNextPage: Boolean(p.hasNextPage ?? p.nextPage),
    totalPages: toNullableNumber(p.totalPages),
  };
}

function mapServerItem(items: Record<string, any>, idx: number): StreamServer {
  const directUrl =
    typeof items.url === 'string' && /^https?:\/\//i.test(items.url)
      ? items.url
      : typeof items.embedUrl === 'string' && /^https?:\/\//i.test(items.embedUrl)
        ? items.embedUrl
        : typeof items.directUrl === 'string' && /^https?:\/\//i.test(items.directUrl)
          ? items.directUrl
          : typeof items.src === 'string' && /^https?:\/\//i.test(items.src)
            ? items.src
            : undefined;

  const serverId = String(
    items.serverId ||
      items.id ||
      items.slug ||
      extractSlugFromHref(items.href) ||
      (directUrl
        ? `direct-${idx}-${items.title || items.name || 'srv'}`
        : '')
  );

  return {
    title: String(items.title || items.name || items.server || `Server ${idx + 1}`),
    serverId,
    directUrl,
  };
}

function normalizeQualities(d: Record<string, any>): StreamQuality[] {
  // Format baru episode: data.details.server.qualityList.
  const rawQualities =
    d.server?.qualities ||
    d.server?.qualityList ||
    d.qualities ||
    d.qualityList ||
    d.mirror ||
    d.streaming ||
    d.servers ||
    [];

  if (Array.isArray(rawQualities)) {
    const isFlatServerList =
      rawQualities.length > 0 &&
      !Array.isArray(rawQualities[0]?.serverList) &&
      !Array.isArray(rawQualities[0]?.servers) &&
      (rawQualities[0]?.url ||
        rawQualities[0]?.embedUrl ||
        rawQualities[0]?.serverId);

    if (isFlatServerList) {
      const mapped = rawQualities
        .map((s: Record<string, any>, idx: number) => mapServerItem(s, idx))
        .filter((s: StreamServer) => Boolean(s.serverId));

      return mapped.length > 0
        ? [{ title: 'Server Tersedia', serverList: mapped }]
        : [];
    }

    return rawQualities
      .map((q: Record<string, any>) => {
        const list = Array.isArray(q.serverList)
          ? q.serverList
          : Array.isArray(q.servers)
            ? q.servers
            : [];

        return {
          title: String(q.title || q.quality || 'Default'),
          serverList: list
            .map((s: Record<string, any>, idx: number) => mapServerItem(s, idx))
            .filter((s: StreamServer) => Boolean(s.serverId)),
        };
      })
      .filter((q: StreamQuality) => q.serverList.length > 0);
  }

  if (rawQualities && typeof rawQualities === 'object') {
    return Object.entries(rawQualities)
      .map(([qualityName, servers]) => ({
        title: qualityName,
        serverList: Array.isArray(servers)
          ? servers
              .map((s: Record<string, any>, idx: number) => mapServerItem(s, idx))
              .filter((s: StreamServer) => Boolean(s.serverId))
          : [],
      }))
      .filter((q) => q.serverList.length > 0);
  }

  return [];
}

/**
 * Urutan prioritas server berdasarkan host/player yang terbukti bisa diputar:
 * DesuStream (odcdn/odstream/moedesu), MP4Upload/DTube, lalu Mega dan mirror lain.
 * Dailymotion/Odysee diletakkan paling akhir karena embed-nya bisa menolak domain situs.
 */
export function rankStreamServers(qualities: StreamQuality[]): StreamServer[] {
  const serverWeight = (title: string): number => {
    if (/odcdn|odstream|moedesu|desustream/i.test(title)) return 6;
    if (/mp4load|mp4upload|dtube|d\.tube/i.test(title)) return 5;
    if (/mega/i.test(title)) return 2;
    if (/vidhide/i.test(title)) return 1;
    return 1;
  };
  const qualityWeight = (title: string): number => {
    if (/720/i.test(title)) return 3;
    if (/480/i.test(title)) return 2;
    if (/1080/i.test(title)) return 1;
    return 0;
  };

  return qualities
    .flatMap((q) => q.serverList.map((srv) => ({ srv, q: qualityWeight(q.title) })))
    .sort((a, b) => serverWeight(b.srv.title) - serverWeight(a.srv.title) || b.q - a.q)
    .map(({ srv }) => srv);
}

async function resolveServerEmbedUrl(
  serverId: string,
  source: AnimeSource,
  directUrl?: string
): Promise<string> {
  if (directUrl && /^https?:\/\//i.test(directUrl)) {
    return directUrl;
  }

  const safeServerId = assertSafeId(serverId, 'serverId');
  const res = await fetchStream<Record<string, any>>(
    source,
    'server',
    { id: safeServerId },
    { cache: 'no-store' }
  );
  const data = res.data || {};
  const url = data.url || data.embedUrl || data.streamUrl || data.sourceUrl || '';
  return typeof url === 'string' ? normalizeMediaUrl(url) : '';
}

// Jadwal hanya berisi judul + id, jadi poster diambil dari detail (maks. 3 sekaligus).
const posterCache = new Map<string, Promise<string>>();
const posterQueue: (() => void)[] = [];
let posterActive = 0;

function nextPoster() {
  while (posterActive < 3 && posterQueue.length) posterQueue.shift()!();
}

export function fetchPoster(animeId: string, source: AnimeSource): Promise<string> {
  const key = `${source}:${animeId}`;
  let job = posterCache.get(key);
  if (!job) {
    job = new Promise<string>((resolve) => {
      posterQueue.push(() => {
        posterActive++;
        animeApi
          .getAnimeDetail(animeId, source)
          .then((d) => resolve(d.poster || ''))
          .catch(() => {
            posterCache.delete(key);
            resolve('');
          })
          .finally(() => {
            posterActive--;
            nextPoster();
          });
      });
      nextPoster();
    });
    posterCache.set(key, job);
  }
  return job;
}

function pickListRaw(data: any, keys: string[]): unknown[] {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  for (const key of keys) {
    if (Array.isArray(data[key])) return data[key];
  }
  return [];
}

async function fetchEpisodeStreamInternal(
  episodeId: string,
  source: AnimeSource,
  allowProviderFallback: boolean
): Promise<EpisodeStreamData> {
  const safeEpisodeId = assertSafeId(episodeId, 'episodeId');
  const res = await fetchStream<Record<string, any>>(
    source,
    'episode',
    { id: safeEpisodeId }
  );

  const rawData = res.data || {};
  const d = rawData.details || rawData.episode || rawData || {};
  const qualities = normalizeQualities(d);

  let streamUrl = normalizeMediaUrl(
    String(
      d.defaultStreamingUrl ||
        d.stream_url ||
        d.streamingUrl ||
        d.embedUrl ||
        d.main_url ||
        ''
    )
  );

  let defaultServerId = '';
  let lastResolveError: unknown = null;
  let resolvedFromServer = false;

  // Selalu coba server prioritas dulu; link default hanya jadi cadangan.
  if (qualities.length > 0) {
    const candidates = rankStreamServers(qualities).slice(0, 5);

    for (const candidate of candidates) {
      if (candidate.directUrl) {
        streamUrl = normalizeMediaUrl(candidate.directUrl);
        defaultServerId = candidate.serverId;
        resolvedFromServer = true;
        break;
      }

      try {
        const altUrl = await resolveServerEmbedUrl(
          candidate.serverId,
          source,
          candidate.directUrl
        );

        if (altUrl) {
          streamUrl = altUrl;
          defaultServerId = candidate.serverId;
          resolvedFromServer = true;
          lastResolveError = null;
          break;
        }
      } catch (error) {
        lastResolveError = error;
        // Coba kandidat server berikutnya secara otomatis.
      }
    }
  }

  // Fallback provider otomatis bila seluruh resolve server gagal.
  if (!resolvedFromServer && lastResolveError && allowProviderFallback) {
    const fallbackSource = alternateSource(source);
    try {
      const fallback = await fetchEpisodeStreamInternal(
        safeEpisodeId,
        fallbackSource,
        false
      );
      if (fallback.defaultStreamingUrl) {
        return {
          ...fallback,
          providerSource: fallbackSource,
        };
      }
    } catch {
      // Biarkan error asli dari provider utama yang dilaporkan.
    }
  }

  const prevEpisodeId =
    d.prevEpisode?.episodeId ||
    d.prevEpisode?.slug ||
    d.previous_episode?.slug ||
    d.nav?.prev?.slug ||
    extractSlugFromHref(d.prevEpisode?.sourceUrl || d.prevEpisode?.href || d.nav?.prev?.href) ||
    null;

  const nextEpisodeId =
    d.nextEpisode?.episodeId ||
    d.nextEpisode?.slug ||
    d.next_episode?.slug ||
    d.nav?.next?.slug ||
    extractSlugFromHref(d.nextEpisode?.sourceUrl || d.nextEpisode?.href || d.nav?.next?.href) ||
    null;

  return {
    title: normalizeTitle(d.title || d.episode, 'Episode'),
    animeId: String(
      d.animeId ||
        d.donghuaId ||
        d.anime?.slug ||
        d.donghua?.slug ||
        extractSlugFromHref(
          d.anime?.sourceUrl ||
            d.donghua?.sourceUrl ||
            d.anime?.otakudesuUrl ||
            d.donghua?.anichin_url
        ) ||
        ''
    ),
    defaultStreamingUrl: streamUrl,
    defaultServerId,
    qualities,
    prevEpisodeId,
    nextEpisodeId,
    meta: res.meta,
    providerSource: source,
    serverResolveError:
      !resolvedFromServer && lastResolveError
        ? getFriendlyErrorMessage(lastResolveError)
        : null,
  };
}

export const animeApi = {
  getProviders: async (): Promise<ProvidersResult> => {
    const result = await fetchStreamProviders();
    return {
      providers: result.providers,
      count: result.count,
      meta: result.meta,
    };
  },

  getHome: async (source: AnimeSource = 'anime'): Promise<HomeResult> => {
    const res = await fetchStream<Record<string, any>>(source, 'home');
    const d = res.data || {};

    const ongoingRaw = Array.isArray(d.ongoing)
      ? d.ongoing
      : d.ongoing?.animeList ||
        d.ongoing?.donghuaList ||
        d.ongoing_anime ||
        d.ongoing_donghua ||
        d.latest_release ||
        d.latestRelease?.animeList ||
        d.latestRelease?.donghuaList ||
        d.recent?.animeList ||
        d.recent?.donghuaList ||
        d.animeList ||
        d.donghuaList ||
        [];

    const completedRaw = Array.isArray(d.completed)
      ? d.completed
      : d.completed?.animeList ||
        d.completed?.donghuaList ||
        d.complete_anime ||
        d.completed_donghua ||
        d.finished?.animeList ||
        d.popular_today ||
        d.popularToday?.animeList ||
        d.popularToday?.donghuaList ||
        [];

    return {
      ongoing: normalizeAnimeList(ongoingRaw),
      completed: normalizeAnimeList(completedRaw),
      meta: res.meta,
    };
  },

  getOngoing: async (source: AnimeSource = 'anime', page = 1): Promise<ListResult> => {
    const res = await fetchStream<Record<string, any>>(source, 'ongoing', { page });
    const d = res.data || {};
    const listRaw = pickListRaw(d, [
      'animeList',
      'donghuaList',
      'ongoing_anime',
      'ongoing_donghua',
    ]);

    return {
      list: normalizeAnimeList(listRaw),
      pagination: normalizePagination(res.legacy.pagination ?? d.pagination),
      meta: res.meta,
    };
  },

  getCompleted: async (source: AnimeSource = 'anime', page = 1): Promise<ListResult> => {
    const res = await fetchStream<Record<string, any>>(source, 'completed', { page });
    const d = res.data || {};
    const listRaw = pickListRaw(d, [
      'animeList',
      'donghuaList',
      'complete_anime',
      'completed_donghua',
    ]);

    return {
      list: normalizeAnimeList(listRaw),
      pagination: normalizePagination(res.legacy.pagination ?? d.pagination),
      meta: res.meta,
    };
  },

  getSchedule: async (source: AnimeSource = 'anime'): Promise<ScheduleResult> => {
    const res = await fetchStream<Record<string, any>>(source, 'schedule');
    const rawData = res.data;

    const mapGroup = (group: Record<string, any>): ScheduleDay => ({
      day: String(group.day || group.title || ''),
      animeList: normalizeAnimeList(
        group.animeList ||
          group.donghuaList ||
          group.anime_list ||
          group.donghua_list ||
          []
      ),
    });

    let days: ScheduleDay[] = [];

    if (Array.isArray(rawData)) {
      days = rawData.map((d: Record<string, any>) => mapGroup(d));
    } else if (Array.isArray(rawData?.scheduleList)) {
      days = rawData.scheduleList.map((d: Record<string, any>) => mapGroup(d));
    } else if (Array.isArray(rawData?.days)) {
      days = rawData.days.map((d: Record<string, any>) => mapGroup(d));
    } else if (rawData && typeof rawData === 'object') {
      // Fallback format lama: { Senin: [...], Selasa: [...] }.
      days = Object.entries(rawData)
        .filter(([, val]) => Array.isArray(val))
        .map(([day, list]) => ({
          day,
          animeList: normalizeAnimeList(list),
        }));
    }

    return { days, meta: res.meta };
  },

  searchAnime: async (
    query: string,
    source: AnimeSource = 'anime'
  ): Promise<SearchResult> => {
    const q = query.trim();
    if (!q) {
      throw new StreamApiError('VALIDATION_ERROR', 'Kata kunci pencarian wajib diisi.');
    }

    const res = await fetchStream<Record<string, any>>(source, 'search', { q });
    const d = res.data || {};
    const listRaw = pickListRaw(d, [
      'animeList',
      'donghuaList',
      'search_results',
    ]);

    return {
      list: normalizeAnimeList(listRaw),
      pagination: normalizePagination(res.legacy.pagination ?? d.pagination),
      query: res.legacy.query ?? q,
      meta: res.meta,
    };
  },

  getAnimeDetail: async (
    animeId: string,
    source: AnimeSource = 'anime'
  ): Promise<AnimeDetail> => {
    const safeAnimeId = assertSafeId(animeId, 'animeId');
    const cached = animeMetaCache.get(safeAnimeId);
    const res = await fetchStream<Record<string, any>>(source, 'detail', {
      id: safeAnimeId,
    });

    const d =
      res.data?.details ||
      res.data?.anime ||
      res.data?.donghua ||
      res.data ||
      {};

    const rawEpisodes: Record<string, unknown>[] = Array.isArray(d.episodeList)
      ? d.episodeList
      : Array.isArray(d.episode_lists)
        ? d.episode_lists
        : Array.isArray(d.episodes_list)
          ? d.episodes_list
          : Array.isArray(d.episodes)
            ? d.episodes
            : [];

    const rawGenres: Record<string, unknown>[] = Array.isArray(d.genreList)
      ? d.genreList
      : Array.isArray(d.genres)
        ? d.genres
        : [];

    const synopsisParagraphList = extractSynopsisParagraphs(
      d.synopsis || d.description
    );

    const episodeList = rawEpisodes
      .map((ep: Record<string, unknown>) => {
        const rawTitle = normalizeTitle(ep.title || ep.episode, 'Episode');
        const title = /^\d+(?:\.\d+)?$/.test(rawTitle)
          ? `Episode ${rawTitle}`
          : rawTitle;

        return {
          title,
          episodeId: String(
            ep.episodeId ||
              ep.slug ||
              ep.id ||
              extractSlugFromHref(
                ep.sourceUrl || ep.href || ep.otakudesuUrl || ep.anichin_url
              ) ||
              ''
          ),
          sourceUrl: pickSourceUrl(ep),
        };
      })
      // Entri "pembatas-episode-..." dari Otakudesu adalah placeholder divisi
      // (mis. "Episode 1-900 dalam proses") dan tidak bisa dibuka (502).
      .filter(
        (ep: { episodeId: string }) =>
          Boolean(ep.episodeId) && !/^pembatas-/i.test(ep.episodeId)
      );

    // Donghive mengembalikan halaman episode sebagai "detail" dengan episodeList
    // kosong. Buat entri episode sintetis agar episode tetap bisa ditonton.
    const episodeSlugMatch = safeAnimeId.match(/-(?:episode|eps)-?(\d+)/i);
    if (episodeList.length === 0 && episodeSlugMatch) {
      episodeList.push({
        title: normalizeTitle(d.title, `Episode ${episodeSlugMatch[1]}`),
        episodeId: safeAnimeId,
        sourceUrl: pickSourceUrl(d),
      });
    }

    return {
      title: normalizeTitle(d.title || cached?.title, 'Unknown Title'),

      poster: normalizePosterUrl(d) || cached?.poster || '',

      japanese:
        d.japanese || d.japanese_title || d.native
          ? String(d.japanese || d.japanese_title || d.native)
          : undefined,

      score:
        d.score || d.rating || cached?.score
          ? String(d.score || d.rating || cached?.score)
          : undefined,

      status:
        d.status || cached?.status
          ? String(d.status || cached?.status)
          : undefined,

      studios:
        d.studios || d.studio
          ? String(d.studios || d.studio)
          : undefined,

      aired:
        d.aired || d.release_date || d.released
          ? String(d.aired || d.release_date || d.released)
          : undefined,

      episodes:
        !Array.isArray(d.episodes)
          ? d.episodes || d.total_episode || cached?.episodes
          : cached?.episodes || d.episodes.length,

      synopsis: synopsisParagraphList.join('\n\n') || 'Sinopsis belum tersedia.',
      synopsisParagraphList,

      genres: rawGenres
        .map((g: Record<string, unknown>) => ({
          title: String(g.title || g.name || ''),
          genreId: String(g.genreId || g.slug || g.id || ''),
          sourceUrl: pickSourceUrl(g),
        }))
        .filter((g) => Boolean(g.title || g.genreId)),

      episodeList,

      sourceUrl: pickSourceUrl(d),
      meta: res.meta,
    };
  },

  getEpisodeStream: async (
    episodeId: string,
    source: AnimeSource = 'anime'
  ): Promise<EpisodeStreamData> => {
    return fetchEpisodeStreamInternal(episodeId, source, true);
  },

  getServerEmbedUrl: async (
    serverId: string,
    source: AnimeSource = 'anime',
    directUrl?: string
  ): Promise<string> => {
    return resolveServerEmbedUrl(serverId, source, directUrl);
  },
};
