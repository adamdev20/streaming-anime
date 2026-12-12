export type AnimeSource = 'otakudesu' | 'kuramanime' | 'oploverz';

export interface WajikResponse<T> {
  statusCode?: number;
  statusMessage?: string;
  status?: string;
  message?: string;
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
  defaultServerId?: string;
  qualities: StreamQuality[];
  prevEpisodeId?: string | null;
  nextEpisodeId?: string | null;
}

const envVars = (
  import.meta as unknown as { env?: Record<string, string | undefined> }
).env;

const API_BASE_URL = (
  envVars?.VITE_ANIME_API_BASE_URL || 'https://www.sankavollerei.web.id/anime'
).replace(/\/$/, '');

const animeMetaCache = new Map<string, AnimeSummary>();

function buildSourcePrefix(source: AnimeSource): string {
  if (source === 'otakudesu') return '';
  if (source === 'kuramanime') return '/samehadaku';
  return `/${source}`;
}

async function fetchSanka<T>(
  path: string,
  init?: RequestInit
): Promise<WajikResponse<T>> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.headers || {}),
    },
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `Server mengembalikan respons non-JSON (${res.status}) pada ${path}.`
    );
  }

  const json = await res.json().catch(() => null);
  const isErrorStatus =
    !res.ok ||
    !json ||
    (typeof json.statusCode === 'number' && json.statusCode >= 400) ||
    (typeof json.status === 'string' && json.status.toLowerCase() === 'error');

  if (isErrorStatus) {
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
          extractSlugFromHref(item.href || item.otakudesu_url) ||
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
        item.releaseTime;

      const scoreRaw = item.score || item.rating;

      const summary: AnimeSummary = {
        title: String(item.title || item.name || 'Untitled')
          .replace(/\s+/g, ' ')
          .trim(),
        poster: String(item.poster || item.thumb || item.image || ''),
        episodes: epRaw ? String(epRaw) : undefined,
        animeId: slug,
        latestReleaseDate: dateRaw ? String(dateRaw) : undefined,
        releaseDay:
          item.releaseDay || item.release_day
            ? String(item.releaseDay || item.release_day)
            : undefined,
        score: scoreRaw ? String(scoreRaw) : undefined,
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

function normalizeQualities(d: Record<string, any>): StreamQuality[] {
  const rawQualities = d.server?.qualities || d.qualities || d.mirror || [];

  if (Array.isArray(rawQualities)) {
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
            .map((s: Record<string, any>) => ({
              title: String(s.title || s.name || 'Server'),
              serverId: String(
                s.serverId || s.id || s.slug || extractSlugFromHref(s.href) || ''
              ),
            }))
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
              .map((s: Record<string, any>) => ({
                title: String(s.title || s.name || 'Server'),
                serverId: String(s.serverId || s.id || s.slug || ''),
              }))
              .filter((s: StreamServer) => Boolean(s.serverId))
          : [],
      }))
      .filter((q) => q.serverList.length > 0);
  }

  return [];
}

function isUnembeddableUrl(url: string): boolean {
  if (!url) return true;
  return /desustream/i.test(url);
}

function rankCandidateServers(qualities: StreamQuality[]): StreamServer[] {
  const qualityWeight = (title: string): number => {
    if (/720/i.test(title)) return 3;
    if (/480/i.test(title)) return 2;
    if (/1080/i.test(title)) return 1;
    return 0;
  };

  const serverWeight = (title: string): number => {
    if (/desustream/i.test(title)) return -100;
    if (/odstream|blogger|pdrain|pixeldrain|mp4upload|mega/i.test(title)) return 10;
    if (/vidhide|filemoon|streamwish|kraken/i.test(title)) return 5;
    return 1;
  };

  const sortedQualities = [...qualities].sort(
    (a, b) => qualityWeight(b.title) - qualityWeight(a.title)
  );

  const candidates: StreamServer[] = [];
  for (const q of sortedQualities) {
    const sortedServers = [...q.serverList].sort(
      (a, b) => serverWeight(b.title) - serverWeight(a.title)
    );
    for (const srv of sortedServers) {
      if (!/desustream/i.test(srv.title)) {
        candidates.push(srv);
      }
    }
  }

  return candidates;
}

export const animeApi = {
  getHome: async (source: AnimeSource = 'otakudesu') => {
    const prefix = buildSourcePrefix(source);
    const res = await fetchSanka<Record<string, any>>(`${prefix}/home`);
    const d = res.data || {};

    const ongoingRaw = Array.isArray(d.ongoing)
      ? d.ongoing
      : d.ongoing?.animeList ||
        d.ongoing_anime ||
        d.recent?.animeList ||
        d.latestRelease?.animeList ||
        d.animeList ||
        [];

    const completedRaw = Array.isArray(d.completed)
      ? d.completed
      : d.completed?.animeList ||
        d.complete_anime ||
        d.finished?.animeList ||
        d.popularToday?.animeList ||
        [];

    return {
      ongoing: normalizeAnimeList(ongoingRaw),
      completed: normalizeAnimeList(completedRaw),
    };
  },

  getOngoing: async (source: AnimeSource = 'otakudesu', page = 1) => {
    const prefix = buildSourcePrefix(source);
    const path =
      source === 'otakudesu'
        ? `/ongoing-anime?page=${page}`
        : `${prefix}/ongoing?page=${page}`;
    const res = await fetchSanka<Record<string, any>>(path);
    const listRaw = Array.isArray(res.data)
      ? res.data
      : res.data?.animeList || res.data?.ongoing_anime || [];
    return {
      list: normalizeAnimeList(listRaw),
      pagination: res.pagination,
    };
  },

  getCompleted: async (source: AnimeSource = 'otakudesu', page = 1) => {
    const prefix = buildSourcePrefix(source);
    const path =
      source === 'otakudesu'
        ? `/complete-anime?page=${page}`
        : `${prefix}/completed?page=${page}`;
    const res = await fetchSanka<Record<string, any>>(path);
    const listRaw = Array.isArray(res.data)
      ? res.data
      : res.data?.animeList || res.data?.complete_anime || [];
    return {
      list: normalizeAnimeList(listRaw),
      pagination: res.pagination,
    };
  },

  getSchedule: async (source: AnimeSource = 'otakudesu') => {
    const prefix = buildSourcePrefix(source);
    const res = await fetchSanka<Record<string, any>>(`${prefix}/schedule`);
    const daysRaw = Array.isArray(res.data) ? res.data : res.data?.days || [];
    return daysRaw.map((d: Record<string, any>) => ({
      day: String(d.day || ''),
      animeList: normalizeAnimeList(d.animeList || d.anime_list || []),
    }));
  },

  searchAnime: async (query: string, source: AnimeSource = 'otakudesu') => {
    const prefix = buildSourcePrefix(source);
    const path =
      source === 'otakudesu'
        ? `/search/${encodeURIComponent(query)}`
        : `${prefix}/search?q=${encodeURIComponent(query)}`;
    const res = await fetchSanka<Record<string, any>>(path);
    const listRaw = Array.isArray(res.data)
      ? res.data
      : res.data?.animeList || res.data?.search_results || [];
    return normalizeAnimeList(listRaw);
  },

  getAnimeDetail: async (
    animeId: string,
    source: AnimeSource = 'otakudesu'
  ): Promise<AnimeDetail> => {
    const prefix = buildSourcePrefix(source);
    const cached = animeMetaCache.get(animeId);
    const res = await fetchSanka<Record<string, any>>(
      `${prefix}/anime/${animeId}`
    );
    const d = res.data?.details || res.data?.anime || res.data || {};

    const rawEpisodes = Array.isArray(d.episodeList)
      ? d.episodeList
      : Array.isArray(d.episode_lists)
      ? d.episode_lists
      : [];

    const rawGenres = Array.isArray(d.genreList)
      ? d.genreList
      : Array.isArray(d.genres)
      ? d.genres
      : [];

    return {
      title: String(d.title || cached?.title || 'Unknown Title')
        .replace(/\s+/g, ' ')
        .trim(),
      poster: String(d.poster || d.thumb || cached?.poster || ''),
      japanese:
        d.japanese || d.japanese_title
          ? String(d.japanese || d.japanese_title)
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
        d.aired || d.release_date
          ? String(d.aired || d.release_date)
          : undefined,
      episodes: d.episodes || d.total_episode || cached?.episodes,
      synopsis:
        extractSynopsis(d.synopsis || d.description) ||
        'Sinopsis belum tersedia.',
      genres: rawGenres.map((g: Record<string, unknown>) => ({
        title: String(g.title || g.name || ''),
        genreId: String(g.genreId || g.slug || g.id || ''),
      })),
      episodeList: rawEpisodes
        .map((ep: Record<string, unknown>) => ({
          title: String(ep.title || ep.episode || 'Episode')
            .replace(/\s+/g, ' ')
            .trim(),
          episodeId: String(
            ep.episodeId ||
              ep.slug ||
              ep.id ||
              extractSlugFromHref(ep.href || ep.otakudesu_url) ||
              ''
          ),
        }))
        .filter((ep: { episodeId: string }) => Boolean(ep.episodeId)),
    };
  },

  getEpisodeStream: async (
    episodeId: string,
    source: AnimeSource = 'otakudesu'
  ): Promise<EpisodeStreamData> => {
    const prefix = buildSourcePrefix(source);
    const res = await fetchSanka<Record<string, any>>(
      `${prefix}/episode/${episodeId}`
    );
    const d = res.data || {};
    const qualities = normalizeQualities(d);

    let streamUrl = String(
      d.defaultStreamingUrl || d.stream_url || d.streamingUrl || d.embedUrl || ''
    );
    let defaultServerId = '';

    // Lewati desustream.net (refused to connect) dan otomatis ambil server mirror yang bisa di-embed
    if (isUnembeddableUrl(streamUrl) && qualities.length > 0) {
      const candidates = rankCandidateServers(qualities).slice(0, 3);
      for (const candidate of candidates) {
        try {
          const altUrl = await animeApi.getServerEmbedUrl(
            candidate.serverId,
            source
          );
          if (altUrl && !isUnembeddableUrl(altUrl)) {
            streamUrl = altUrl;
            defaultServerId = candidate.serverId;
            break;
          }
        } catch {
          // Coba kandidat server berikutnya
        }
      }
    }

    return {
      title: String(d.title || d.episode || 'Episode'),
      animeId: String(
        d.animeId ||
          d.anime?.slug ||
          extractSlugFromHref(d.anime?.otakudesu_url) ||
          ''
      ),
      defaultStreamingUrl: streamUrl,
      defaultServerId,
      qualities,
      prevEpisodeId:
        d.prevEpisode?.episodeId ||
        d.previous_episode?.slug ||
        extractSlugFromHref(d.prevEpisode?.href) ||
        null,
      nextEpisodeId:
        d.nextEpisode?.episodeId ||
        d.next_episode?.slug ||
        extractSlugFromHref(d.nextEpisode?.href) ||
        null,
    };
  },

  getServerEmbedUrl: async (
    serverId: string,
    source: AnimeSource = 'otakudesu'
  ): Promise<string> => {
    const prefix = buildSourcePrefix(source);
    try {
      const res = await fetchSanka<Record<string, any>>(
        `${prefix}/server/${serverId}`
      );
      return String(res.data?.url || res.data?.embedUrl || '');
    } catch {
      const postRes = await fetchSanka<Record<string, any>>(
        `${prefix}/server/${serverId}`,
        { method: 'POST' }
      );
      return String(postRes.data?.url || postRes.data?.embedUrl || '');
    }
  },
};
