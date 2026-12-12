export type AnimeSource = 'otakudesu' | 'kuramanime' | 'oploverz';

export interface WajikResponse<T> {
  statusCode: number;
  statusMessage: string;
  message: string;
  data: T;
  pagination?: {
    currentPage: number;
    prevPage: number | null;
    hasPrevPage: boolean;
    nextPage: number | null;
    hasNextPage: boolean;
    totalPages: number;
  };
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
  genres: { title: string; genreId: string }[];
  episodeList: { title: string; episodeId: string }[];
}

export interface StreamServer {
  title: string;
  serverId: string;
}

export interface StreamQuality {
  title: string;
  serverList: StreamServer[];
}

export interface EpisodeStreamData {
  title: string;
  animeId: string;
  defaultStreamingUrl: string;
  qualities: StreamQuality[];
  prevEpisodeId?: string | null;
  nextEpisodeId?: string | null;
}

const envVars = (
  import.meta as unknown as { env?: Record<string, string | undefined> }
).env;
const API_BASE_URL = (
  envVars?.VITE_ANIME_API_BASE_URL || 'https://wajik-anime-api.vercel.app'
).replace(/\/$/, '');

// Simpan metadata card agar halaman detail tidak pernah kehilangan judul/poster
const animeMetaCache = new Map<string, AnimeSummary>();

async function fetchWajik<T>(path: string): Promise<WajikResponse<T>> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      Accept: 'application/json',
    },
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `Server mengembalikan format non-JSON (${res.status}) pada ${path}.`
    );
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json || (json.statusCode && json.statusCode >= 400)) {
    throw new Error(
      json?.message || `API Error (${res.status}) pada endpoint ${path}`
    );
  }
  return json;
}

function extractSlugFromHref(href: unknown): string {
  if (typeof href !== 'string' || !href) return '';
  const cleaned = href.replace(/\/+$/, '');
  const parts = cleaned.split('/');
  return parts[parts.length - 1] || '';
}

function normalizeAnimeList(raw: unknown): AnimeSummary[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item: Record<string, unknown>) => {
      const slug = String(
        item.animeId ||
          item.slug ||
          item.id ||
          extractSlugFromHref(item.href) ||
          ''
      );

      const summary: AnimeSummary = {
        title: String(item.title || 'Untitled').replace(/\s+/g, ' ').trim(),
        poster: String(item.poster || ''),
        episodes:
          item.episodes || item.episode
            ? String(item.episodes || item.episode)
            : undefined,
        animeId: slug,
        latestReleaseDate:
          item.latestReleaseDate || item.releaseTime
            ? String(item.latestReleaseDate || item.releaseTime)
            : undefined,
        releaseDay: item.releaseDay ? String(item.releaseDay) : undefined,
        score: item.score ? String(item.score) : undefined,
        status: item.status ? String(item.status) : undefined,
      };

      if (slug) {
        animeMetaCache.set(slug, summary);
      }
      return summary;
    })
    .filter((item) => Boolean(item.animeId));
}

function extractSynopsis(rawSynopsis: unknown): string {
  if (typeof rawSynopsis === 'string' && rawSynopsis.trim()) {
    return rawSynopsis.trim();
  }
  if (
    rawSynopsis &&
    typeof rawSynopsis === 'object' &&
    Array.isArray((rawSynopsis as { paragraphs?: unknown[] }).paragraphs)
  ) {
    const joined = (rawSynopsis as { paragraphs: unknown[] }).paragraphs
      .map((p) => String(p || '').trim())
      .filter(Boolean)
      .join('\n\n');
    if (joined) return joined;
  }
  return '';
}

function mapDetailObject(
  d: Record<string, any>,
  cached?: AnimeSummary
): AnimeDetail {
  const title = String(d.title || d.name || cached?.title || 'Unknown Title')
    .replace(/\s+/g, ' ')
    .trim();
  const poster = String(
    d.poster || d.image || d.thumbnail || d.cover || cached?.poster || ''
  );
  const synopsis =
    extractSynopsis(d.synopsis || d.description) || 'Sinopsis belum tersedia.';

  const rawEpisodes = Array.isArray(d.episodeList)
    ? d.episodeList
    : Array.isArray(d.episodes)
    ? d.episodes
    : [];

  return {
    title,
    poster,
    japanese: d.japanese ? String(d.japanese) : undefined,
    score: d.score || cached?.score ? String(d.score || cached?.score) : undefined,
    status:
      d.status || cached?.status ? String(d.status || cached?.status) : undefined,
    studios: d.studios ? String(d.studios) : undefined,
    aired: d.aired ? String(d.aired) : undefined,
    episodes: d.episodes && !Array.isArray(d.episodes) ? d.episodes : cached?.episodes,
    synopsis,
    genres: Array.isArray(d.genreList) ? d.genreList : [],
    episodeList: rawEpisodes
      .map((ep: Record<string, unknown>) => ({
        title: String(ep.title || 'Episode').replace(/\s+/g, ' ').trim(),
        episodeId: String(
          ep.episodeId || ep.slug || ep.id || extractSlugFromHref(ep.href) || ''
        ),
      }))
      .filter((ep) => Boolean(ep.episodeId)),
  };
}

function hasValidAnimeData(d: Record<string, any>): boolean {
  const hasTitle = Boolean(String(d.title || d.name || '').trim());
  const hasEpisodes =
    (Array.isArray(d.episodeList) && d.episodeList.length > 0) ||
    (Array.isArray(d.episodes) && d.episodes.length > 0);
  return hasTitle && hasEpisodes;
}

export const animeApi = {
  getHome: async (source: AnimeSource = 'oploverz') => {
    const res = await fetchWajik<Record<string, any>>(`/${source}/home`);
    const d = res.data || {};

    const ongoingRaw = Array.isArray(d.ongoing)
      ? d.ongoing
      : d.ongoing?.animeList ||
        d.latestRelease?.animeList ||
        d.recent?.animeList ||
        d.animeList ||
        [];

    const completedRaw = Array.isArray(d.completed)
      ? d.completed
      : d.completed?.animeList ||
        d.popularToday?.animeList ||
        d.finished?.animeList ||
        [];

    let ongoing = normalizeAnimeList(ongoingRaw);
    let completed = normalizeAnimeList(completedRaw);

    if (!d.ongoing && !d.completed) {
      const [ongoingRes, completedRes] = await Promise.all([
        animeApi.getOngoing(source, 1).catch(() => ({ list: [] as AnimeSummary[] })),
        animeApi.getCompleted(source, 1).catch(() => ({ list: [] as AnimeSummary[] })),
      ]);

      if (ongoingRes.list.length > 0) ongoing = ongoingRes.list;
      if (completedRes.list.length > 0) completed = completedRes.list;
    }

    return { ongoing, completed };
  },

  getOngoing: async (source: AnimeSource = 'oploverz', page = 1) => {
    const res = await fetchWajik<Record<string, any>>(
      `/${source}/ongoing?page=${page}`
    );
    const listRaw = Array.isArray(res.data)
      ? res.data
      : res.data?.animeList || [];
    return {
      list: normalizeAnimeList(listRaw),
      pagination: res.pagination,
    };
  },

  getCompleted: async (source: AnimeSource = 'oploverz', page = 1) => {
    const res = await fetchWajik<Record<string, any>>(
      `/${source}/completed?page=${page}`
    );
    const listRaw = Array.isArray(res.data)
      ? res.data
      : res.data?.animeList || [];
    return {
      list: normalizeAnimeList(listRaw),
      pagination: res.pagination,
    };
  },

  getSchedule: async (source: AnimeSource = 'oploverz') => {
    const res = await fetchWajik<Record<string, any>>(`/${source}/schedule`);
    const daysRaw = Array.isArray(res.data) ? res.data : res.data?.days || [];
    return daysRaw.map((d: { day: string; animeList: unknown[] }) => ({
      day: d.day,
      animeList: normalizeAnimeList(d.animeList),
    }));
  },

  searchAnime: async (query: string, source: AnimeSource = 'oploverz') => {
    const res = await fetchWajik<Record<string, any>>(
      `/${source}/search?q=${encodeURIComponent(query)}`
    );
    const listRaw = Array.isArray(res.data)
      ? res.data
      : res.data?.animeList || [];
    return normalizeAnimeList(listRaw);
  },

  getAnimeDetail: async (
    animeId: string,
    source: AnimeSource = 'oploverz'
  ): Promise<AnimeDetail> => {
    const cached = animeMetaCache.get(animeId);
    const strippedSlug = animeId.replace(/-episode-\d+.*$/i, '');

    // 1. Coba endpoint detail anime utama (termasuk slug seri tanpa "-episode-xx")
    const candidateSlugs =
      strippedSlug && strippedSlug !== animeId
        ? [strippedSlug, animeId]
        : [animeId];

    for (const slug of candidateSlugs) {
      try {
        const res = await fetchWajik<Record<string, any>>(
          `/${source}/anime/${slug}`
        );
        const d = res?.data?.details || res?.data?.anime || res?.data || {};
        if (hasValidAnimeData(d)) {
          return mapDetailObject(d, cached);
        }
      } catch {
        // Lanjut ke kandidat berikutnya
      }
    }

    // 2. Fallback jika item berasal dari feed episode (seperti Oploverz /home)
    const epRes = await fetchWajik<Record<string, any>>(
      `/${source}/episode/${animeId}`
    );
    const epData = epRes?.data || {};

    // Jika respons episode punya animeId induk yang valid, coba fetch sekali lagi
    const parentId = String(
      epData.animeId || extractSlugFromHref(epData.animeHref) || ''
    );
    if (parentId && parentId !== animeId) {
      try {
        const parentRes = await fetchWajik<Record<string, any>>(
          `/${source}/anime/${parentId}`
        );
        const pd =
          parentRes?.data?.details || parentRes?.data?.anime || parentRes?.data || {};
        if (hasValidAnimeData(pd)) {
          return mapDetailObject(pd, cached);
        }
      } catch {
        // Gunakan data episode langsung
      }
    }

    const baseTitle = String(epData.title || cached?.title || animeId)
      .replace(/\s+/g, ' ')
      .trim();
    const cleanSeriesTitle = baseTitle
      .replace(/\s*Episode\s*\d+.*$/i, '')
      .trim();

    const episodes: { title: string; episodeId: string }[] = [];

    const nextId = String(
      epData.nextEpisode?.episodeId ||
        extractSlugFromHref(epData.nextEpisode?.href) ||
        ''
    );
    if (nextId) {
      episodes.push({
        title: String(epData.nextEpisode?.title || 'Episode Berikutnya'),
        episodeId: nextId,
      });
    }

    episodes.push({
      title: baseTitle,
      episodeId: animeId,
    });

    const prevId = String(
      epData.prevEpisode?.episodeId ||
        extractSlugFromHref(epData.prevEpisode?.href) ||
        ''
    );
    if (prevId) {
      episodes.push({
        title: String(epData.prevEpisode?.title || 'Episode Sebelumnya'),
        episodeId: prevId,
      });
    }

    return {
      title: cleanSeriesTitle || baseTitle,
      poster: String(epData.poster || cached?.poster || ''),
      status: cached?.status || 'Ongoing',
      score: cached?.score,
      episodes: cached?.episodes,
      synopsis:
        extractSynopsis(epData.synopsis) ||
        `Streaming ${baseTitle} Subtitle Indonesia.`,
      genres: Array.isArray(epData.genreList) ? epData.genreList : [],
      episodeList: episodes,
    };
  },

  getEpisodeStream: async (
    episodeId: string,
    source: AnimeSource = 'oploverz'
  ): Promise<EpisodeStreamData> => {
    const res = await fetchWajik<Record<string, any>>(
      `/${source}/episode/${episodeId}`
    );
    const d = res.data || {};
    const rawQualities = d.server?.qualities || d.qualities || [];

    const qualities: StreamQuality[] = Array.isArray(rawQualities)
      ? rawQualities.map((q: Record<string, any>) => ({
          title: String(q.title || 'Default'),
          serverList: Array.isArray(q.serverList)
            ? q.serverList.map((s: Record<string, any>) => ({
                title: String(s.title || 'Server'),
                serverId: String(
                  s.serverId || s.id || extractSlugFromHref(s.href) || ''
                ),
              }))
            : [],
        }))
      : [];

    let streamUrl = String(
      d.defaultStreamingUrl || d.streamingUrl || d.embedUrl || ''
    );
    if (
      !streamUrl &&
      qualities.length > 0 &&
      qualities[0].serverList?.length > 0
    ) {
      const firstServerId = qualities[0].serverList[0].serverId;
      streamUrl = await animeApi.getServerEmbedUrl(firstServerId, source);
    }

    return {
      title: String(d.title || 'Episode'),
      animeId: String(d.animeId || ''),
      defaultStreamingUrl: streamUrl,
      qualities,
      prevEpisodeId:
        d.prevEpisode?.episodeId ||
        extractSlugFromHref(d.prevEpisode?.href) ||
        null,
      nextEpisodeId:
        d.nextEpisode?.episodeId ||
        extractSlugFromHref(d.nextEpisode?.href) ||
        null,
    };
  },

  getServerEmbedUrl: async (
    serverId: string,
    source: AnimeSource = 'oploverz'
  ): Promise<string> => {
    const res = await fetchWajik<{ url?: string }>(
      `/${source}/server/${serverId}`
    );
    return res.data?.url || '';
  },
};
