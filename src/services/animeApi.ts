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

const API_PREFIX = '/api';

async function fetchWajik<T>(path: string): Promise<WajikResponse<T>> {
  const res = await fetch(`${API_PREFIX}${path}`);
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || (json.statusCode && json.statusCode >= 400)) {
    throw new Error(
      json?.message || `API Error (${res.status}) pada endpoint ${path}`
    );
  }
  return json;
}

function normalizeAnimeList(raw: unknown): AnimeSummary[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item: Record<string, unknown>) => ({
    title: String(item.title || 'Untitled'),
    poster: String(item.poster || ''),
    episodes: item.episodes ? String(item.episodes) : undefined,
    animeId: String(item.animeId || item.slug || item.id || ''),
    latestReleaseDate: item.latestReleaseDate
      ? String(item.latestReleaseDate)
      : undefined,
    releaseDay: item.releaseDay ? String(item.releaseDay) : undefined,
    score: item.score ? String(item.score) : undefined,
    status: item.status ? String(item.status) : undefined,
  }));
}

export const animeApi = {
  getHome: async (source: AnimeSource = 'otakudesu') => {
    const res = await fetchWajik<Record<string, any>>(`/${source}/home`);
    const d = res.data || {};
    const ongoingRaw =
      d.ongoing?.animeList || d.recent?.animeList || d.animeList || [];
    const completedRaw =
      d.completed?.animeList || d.finished?.animeList || [];

    return {
      ongoing: normalizeAnimeList(ongoingRaw),
      completed: normalizeAnimeList(completedRaw),
    };
  },

  getOngoing: async (source: AnimeSource = 'otakudesu', page = 1) => {
    const res = await fetchWajik<{ animeList: unknown[] }>(
      `/${source}/ongoing?page=${page}`
    );
    return {
      list: normalizeAnimeList(res.data?.animeList),
      pagination: res.pagination,
    };
  },

  getCompleted: async (source: AnimeSource = 'otakudesu', page = 1) => {
    const res = await fetchWajik<{ animeList: unknown[] }>(
      `/${source}/completed?page=${page}`
    );
    return {
      list: normalizeAnimeList(res.data?.animeList),
      pagination: res.pagination,
    };
  },

  getSchedule: async (source: AnimeSource = 'otakudesu') => {
    const res = await fetchWajik<{
      days?: { day: string; animeList: unknown[] }[];
    }>(`/${source}/schedule`);
    return (res.data?.days || []).map((d) => ({
      day: d.day,
      animeList: normalizeAnimeList(d.animeList),
    }));
  },

  searchAnime: async (query: string, source: AnimeSource = 'otakudesu') => {
    const res = await fetchWajik<{ animeList: unknown[] }>(
      `/${source}/search?q=${encodeURIComponent(query)}`
    );
    return normalizeAnimeList(res.data?.animeList);
  },

  getAnimeDetail: async (
    animeId: string,
    source: AnimeSource = 'otakudesu'
  ): Promise<AnimeDetail> => {
    const res = await fetchWajik<Record<string, any>>(
      `/${source}/anime/${animeId}`
    );
    const d = res.data || {};
    const rawSynopsis = d.synopsis;
    const synopsisText =
      typeof rawSynopsis === 'string'
        ? rawSynopsis
        : Array.isArray(rawSynopsis?.paragraphs)
        ? rawSynopsis.paragraphs.join('\n\n')
        : 'Sinopsis belum tersedia.';

    return {
      title: String(d.title || 'Unknown Title'),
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
            episodeId: String(ep.episodeId || ep.slug || ep.id || ''),
          }))
        : [],
    };
  },

  getEpisodeStream: async (
    episodeId: string,
    source: AnimeSource = 'otakudesu'
  ): Promise<EpisodeStreamData> => {
    const res = await fetchWajik<Record<string, any>>(
      `/${source}/episode/${episodeId}`
    );
    const d = res.data || {};
    const qualities: StreamQuality[] = d.server?.qualities || [];

    // Ambil URL default atau otomatis ambil server pertama jika defaultStreamingUrl kosong
    let streamUrl = String(d.defaultStreamingUrl || d.streamingUrl || '');
    if (!streamUrl && qualities.length > 0 && qualities[0].serverList?.length > 0) {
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
    source: AnimeSource = 'otakudesu'
  ): Promise<string> => {
    const res = await fetchWajik<{ url?: string }>(
      `/${source}/server/${serverId}`
    );
    return res.data?.url || '';
  },
};
