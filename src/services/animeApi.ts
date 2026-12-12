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
      const slug =
        item.animeId ||
        item.slug ||
        item.id ||
        extractSlugFromHref(item.href);

      return {
        title: String(item.title || 'Untitled').replace(/\s+/g, ' ').trim(),
        poster: String(item.poster || ''),
        episodes: item.episodes ? String(item.episodes) : undefined,
        animeId: String(slug || ''),
        latestReleaseDate:
          item.latestReleaseDate || item.releaseTime
            ? String(item.latestReleaseDate || item.releaseTime)
            : undefined,
        releaseDay: item.releaseDay ? String(item.releaseDay) : undefined,
        score: item.score ? String(item.score) : undefined,
        status: item.status ? String(item.status) : undefined,
      };
    })
    .filter((item) => Boolean(item.animeId));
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

    // Jika endpoint /home belum memisahkan daftar seri ongoing/completed (seperti Oploverz),
    // ambil daftar seri langsung dari /ongoing dan /completed agar halaman detail selalu valid
    if (!d.ongoing && !d.completed) {
      const [ongoingRes, completedRes] = await Promise.all([
        animeApi.getOngoing(source, 1).catch(() => ({ list: [] as AnimeSummary[] })),
        animeApi.getCompleted(source, 1).catch(() => ({ list: [] as AnimeSummary[] })),
      ]);

      if (ongoingRes.list.length > 0) {
        ongoing = ongoingRes.list;
      }
      if (completedRes.list.length > 0) {
        completed = completedRes.list;
      }
    }

    return {
      ongoing,
      completed,
    };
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
    let res: WajikResponse<Record<string, any>> | null = null;

    try {
      res = await fetchWajik<Record<string, any>>(
        `/${source}/anime/${animeId}`
      );
    } catch (err) {
      // Fallback jika slug yang diklik adalah slug episode (misal: one-piece-episode-1180-subtitle-indonesia)
      const strippedSlug = animeId.replace(/-episode-\d+.*$/i, '');
      if (strippedSlug && strippedSlug !== animeId) {
        try {
          res = await fetchWajik<Record<string, any>>(
            `/${source}/anime/${strippedSlug}`
          );
        } catch {
          const epRes = await fetchWajik<Record<string, any>>(
            `/${source}/episode/${animeId}`
          );
          const epData = epRes.data || {};
          return {
            title: String(epData.title || animeId),
            poster: String(epData.poster || ''),
            synopsis: 'Langsung putar episode di bawah ini.',
            genres: [],
            episodeList: [
              {
                title: String(epData.title || 'Tonton Episode'),
                episodeId: animeId,
              },
            ],
          };
        }
      } else {
        throw err;
      }
    }

    const d = res?.data || {};
    const rawSynopsis = d.synopsis;
    const synopsisText =
      typeof rawSynopsis === 'string'
        ? rawSynopsis
        : Array.isArray(rawSynopsis?.paragraphs)
        ? rawSynopsis.paragraphs.join('\n\n')
        : 'Sinopsis belum tersedia.';

    return {
      title: String(d.title || 'Unknown Title').replace(/\s+/g, ' ').trim(),
      poster: String(d.poster || ''),
      japanese: d.japanese ? String(d.japanese) : undefined,
      score: d.score ? String(d.score) : undefined,
      status: d.status ? String(d.status) : undefined,
      studios: d.studios ? String(d.studios) : undefined,
      aired: d.aired ? String(d.aired) : undefined,
      episodes: d.episodes,
      synopsis: synopsisText,
      genres: Array.isArray(d.genreList) ? d.genreList : [],
      episodeList: Array.isArray(d.episodeList)
        ? d.episodeList.map((ep: Record<string, unknown>) => ({
            title: String(ep.title || 'Episode'),
            episodeId: String(
              ep.episodeId || ep.slug || ep.id || extractSlugFromHref(ep.href) || ''
            ),
          }))
        : [],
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
    const qualities: StreamQuality[] = d.server?.qualities || [];

    let streamUrl = String(d.defaultStreamingUrl || d.streamingUrl || '');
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
      prevEpisodeId: d.prevEpisode?.episodeId || null,
      nextEpisodeId: d.nextEpisode?.episodeId || null,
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
