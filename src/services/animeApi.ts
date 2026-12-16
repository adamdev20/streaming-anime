export type AnimeSource = 'anime' | 'donghua';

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
}

const API_BASE_URL = 'https://api.adamsnyder.my.id/api/stream';

const animeMetaCache = new Map<string, AnimeSummary>();

function buildSourcePrefix(source: AnimeSource): string {
  return source === 'donghua' ? '/donghua' : '';
}

// Terjemahkan path lama ke format SnyderAPI: /{anime|donghua}/{endpoint}?id=...
function toSnyderPath(path: string): string {
  const [route, query = ''] = path.split('?');
  const parts = route.split('/').filter(Boolean);
  const type = parts[0] === 'donghua' ? parts.shift() : 'anime';
  const [name, value] = parts;
  const params = new URLSearchParams(query);
  const aliases: Record<string, string> = {
    anime: 'detail',
    'ongoing-anime': 'ongoing',
    'complete-anime': 'completed',
  };
  const endpoint = aliases[name] || name;

  if (value) {
    const key = endpoint === 'search' ? 'q' : /ongoing|completed/.test(endpoint) ? 'page' : 'id';
    params.set(key, decodeURIComponent(value));
  }
  const qs = params.toString();
  return `/${type}/${endpoint}${qs ? `?${qs}` : ''}`;
}

// Samakan bentuk data SnyderAPI dengan yang dibaca web ini.
function adaptData(data: any): any {
  if (data?.details) {
    const d = data.details;
    return d.server?.qualityList
      ? { ...d, server: { ...d.server, qualities: d.server.qualityList } }
      : d;
  }
  const days = data?.scheduleList || data?.days;
  if (Array.isArray(days)) {
    return days.map((x: any) => ({ ...x, day: x.day || x.title }));
  }
  return data;
}

async function fetchSanka<T>(
  path: string,
  init?: RequestInit
): Promise<WajikResponse<T>> {
  const res = await fetch(`${API_BASE_URL}${toSnyderPath(path)}`, {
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
    (typeof json.status === 'string' &&
      json.status.toLowerCase() === 'error');

  if (isErrorStatus) {
    throw new Error(
      json?.message || `API Error (${res.status}) pada endpoint ${path}`
    );
  }

  if (json.data) json.data = adaptData(json.data);
  // Judul dari donghive kadang dobel, dipisah karakter tab.
  if (json.data) {
    json.data = JSON.parse(JSON.stringify(json.data), (key, v) =>
      key === 'title' && typeof v === 'string' ? v.split('\t')[0].trim() : v
    );
  }

  // Kartu donghua di beranda menunjuk halaman episode, yang tidak punya daftar episode.
  const series = path.replace(/-episode-\d+[^/?]*$/i, '');
  if (path.startsWith('/donghua/detail/') && series !== path && !json.data?.episodeList?.length) {
    return fetchSanka<T>(series, init);
  }

  // Mendukung respons dengan maupun tanpa wrapper data.
  // API Donghua Sanka menggunakan struktur JSON langsung di root.
  if (
    typeof json === 'object' &&
    json !== null &&
    json.data === undefined
  ) {
    return {
      ...json,
      data: json,
    } as WajikResponse<T>;
  }

  return json as WajikResponse<T>;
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
    if (url.startsWith('//')) url = `https:${url}`;
    // Halaman HTTPS memblokir gambar HTTP (mixed content).
    url = url.replace(/^http:\/\//i, 'https://');
    return url;
  }
  return '';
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
          item.donghuaId ||
          item.slug ||
          item.id ||
          extractSlugFromHref(
            item.href || item.otakudesu_url || item.anichin_url
          ) ||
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

  // SnyderAPI memakai { paragraphList: [...] }.
  const list = (rawSynopsis as { paragraphList?: unknown } | null | undefined)?.paragraphList;
  if (Array.isArray(list)) return extractSynopsis({ paragraphs: list });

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

function mapServerItem(s: Record<string, any>, idx: number): StreamServer {
  const directUrl =
    typeof s.url === 'string' && s.url.startsWith('http')
      ? s.url
      : typeof s.embedUrl === 'string' && s.embedUrl.startsWith('http')
      ? s.embedUrl
      : typeof s.src === 'string' && s.src.startsWith('http')
      ? s.src
      : undefined;

  const serverId = String(
    s.serverId ||
      s.id ||
      s.slug ||
      extractSlugFromHref(s.href) ||
      (directUrl ? `direct-${idx}-${s.title || s.name || 'srv'}` : '')
  );

  return {
    title: String(s.title || s.name || s.server || `Server ${idx + 1}`),
    serverId,
    directUrl,
  };
}

function normalizeQualities(d: Record<string, any>): StreamQuality[] {
  const rawQualities =
    d.server?.qualities ||
    d.qualities ||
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
        .map((s: Record<string, any>, idx: number) =>
          mapServerItem(s, idx)
        )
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
            .map((s: Record<string, any>, idx: number) =>
              mapServerItem(s, idx)
            )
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
              .map((s: Record<string, any>, idx: number) =>
                mapServerItem(s, idx)
              )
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
  // Urutan prioritas: VidHide, lalu Mega, lalu server lain. Ubah di sini kalau perlu.
  const serverWeight = (title: string): number => {
    if (/vidhide/i.test(title)) return 3;
    if (/mega/i.test(title)) return 2;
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
    .filter(({ srv }) => !/desustream/i.test(srv.title))
    .sort((a, b) => serverWeight(b.srv.title) - serverWeight(a.srv.title) || b.q - a.q)
    .map(({ srv }) => srv);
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

export const animeApi = {
  getHome: async (source: AnimeSource = 'anime') => {
    const prefix = buildSourcePrefix(source);
    const res = await fetchSanka<Record<string, any>>(`${prefix}/home`);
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
    };
  },

  getOngoing: async (source: AnimeSource = 'anime', page = 1) => {
    const prefix = buildSourcePrefix(source);

    const path =
      source === 'anime'
        ? `/ongoing-anime?page=${page}`
        : `${prefix}/ongoing/${page}`;

    const res = await fetchSanka<Record<string, any>>(path);

    const listRaw = Array.isArray(res.data)
      ? res.data
      : res.data?.animeList ||
        res.data?.donghuaList ||
        res.data?.ongoing_anime ||
        res.data?.ongoing_donghua ||
        [];

    return {
      list: normalizeAnimeList(listRaw),
      pagination: res.pagination,
    };
  },

  getCompleted: async (source: AnimeSource = 'anime', page = 1) => {
    const prefix = buildSourcePrefix(source);

    const path =
      source === 'anime'
        ? `/complete-anime?page=${page}`
        : `${prefix}/completed/${page}`;

    const res = await fetchSanka<Record<string, any>>(path);

    const listRaw = Array.isArray(res.data)
      ? res.data
      : res.data?.animeList ||
        res.data?.donghuaList ||
        res.data?.complete_anime ||
        res.data?.completed_donghua ||
        [];

    return {
      list: normalizeAnimeList(listRaw),
      pagination: res.pagination,
    };
  },

  getSchedule: async (source: AnimeSource = 'anime') => {
    const prefix = buildSourcePrefix(source);
    const res = await fetchSanka<Record<string, any>>(`${prefix}/schedule`);
    const rawData = res.data;

    if (Array.isArray(rawData)) {
      return rawData.map((d: Record<string, any>) => ({
        day: String(d.day || ''),
        animeList: normalizeAnimeList(
          d.animeList || d.donghuaList || d.anime_list || d.donghua_list || []
        ),
      }));
    }

    if (Array.isArray(rawData?.days)) {
      return rawData.days.map((d: Record<string, any>) => ({
        day: String(d.day || ''),
        animeList: normalizeAnimeList(
          d.animeList || d.donghuaList || d.anime_list || d.donghua_list || []
        ),
      }));
    }

    if (rawData && typeof rawData === 'object') {
      return Object.entries(rawData)
        .filter(([, val]) => Array.isArray(val))
        .map(([day, list]) => ({
          day,
          animeList: normalizeAnimeList(list),
        }));
    }

    return [];
  },

  searchAnime: async (query: string, source: AnimeSource = 'anime') => {
    const prefix = buildSourcePrefix(source);
    const primaryPath = `${prefix}/search/${encodeURIComponent(query)}`;

    let res: WajikResponse<Record<string, any>>;

    try {
      res = await fetchSanka<Record<string, any>>(primaryPath);
    } catch (err) {
      if (source === 'donghua') {
        res = await fetchSanka<Record<string, any>>(
          `${prefix}/search?q=${encodeURIComponent(query)}`
        );
      } else {
        throw err;
      }
    }

    const listRaw = Array.isArray(res.data)
      ? res.data
      : res.data?.animeList ||
        res.data?.donghuaList ||
        res.data?.search_results ||
        [];

    return normalizeAnimeList(listRaw);
  },

  getAnimeDetail: async (
    animeId: string,
    source: AnimeSource = 'anime'
  ): Promise<AnimeDetail> => {
    const prefix = buildSourcePrefix(source);
    const cached = animeMetaCache.get(animeId);

    // Donghua menggunakan endpoint /donghua/detail/:slug.
    const detailPath =
      source === 'donghua'
        ? `${prefix}/detail/${animeId}`
        : `${prefix}/anime/${animeId}`;

    const res = await fetchSanka<Record<string, any>>(detailPath);

    const d =
      res.data?.details ||
      res.data?.anime ||
      res.data?.donghua ||
      res.data ||
      {};

    const rawEpisodes = Array.isArray(d.episodeList)
      ? d.episodeList
      : Array.isArray(d.episode_lists)
      ? d.episode_lists
      : Array.isArray(d.episodes_list)
      ? d.episodes_list
      : Array.isArray(d.episodes)
      ? d.episodes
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
              extractSlugFromHref(
                ep.href || ep.otakudesu_url || ep.anichin_url
              ) ||
              ''
          ),
        }))
        .filter((ep: { episodeId: string }) => Boolean(ep.episodeId)),
    };
  },

  getEpisodeStream: async (
    episodeId: string,
    source: AnimeSource = 'anime'
  ): Promise<EpisodeStreamData> => {
    const prefix = buildSourcePrefix(source);

    const res = await fetchSanka<Record<string, any>>(
      `${prefix}/episode/${episodeId}`
    );

    const d = res.data || {};
    const qualities = normalizeQualities(d);

    let streamUrl = String(
      d.defaultStreamingUrl ||
        d.stream_url ||
        d.streamingUrl ||
        d.embedUrl ||
        d.main_url ||
        ''
    );

    let defaultServerId = '';

    // Selalu coba server prioritas dulu; link default hanya jadi cadangan.
    if (qualities.length > 0) {
      const candidates = rankCandidateServers(qualities).slice(0, 4);

      for (const candidate of candidates) {
        if (
          candidate.directUrl &&
          !isUnembeddableUrl(candidate.directUrl)
        ) {
          streamUrl = candidate.directUrl;
          defaultServerId = candidate.serverId;
          break;
        }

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
          // Coba kandidat server berikutnya.
        }
      }
    }

    return {
      title: String(d.title || d.episode || 'Episode'),

      animeId: String(
        d.animeId ||
          d.donghuaId ||
          d.anime?.slug ||
          d.donghua?.slug ||
          extractSlugFromHref(
            d.anime?.otakudesu_url || d.donghua?.anichin_url
          ) ||
          ''
      ),

      defaultStreamingUrl: streamUrl,
      defaultServerId,
      qualities,

      prevEpisodeId:
        d.prevEpisode?.episodeId ||
        d.previous_episode?.slug ||
        d.nav?.prev?.slug ||
        extractSlugFromHref(d.prevEpisode?.href || d.nav?.prev?.href) ||
        null,

      nextEpisodeId:
        d.nextEpisode?.episodeId ||
        d.next_episode?.slug ||
        d.nav?.next?.slug ||
        extractSlugFromHref(d.nextEpisode?.href || d.nav?.next?.href) ||
        null,
    };
  },

  getServerEmbedUrl: async (
    serverId: string,
    source: AnimeSource = 'anime',
    directUrl?: string
  ): Promise<string> => {
    if (directUrl && directUrl.startsWith('http')) {
      return directUrl;
    }

    const prefix = buildSourcePrefix(source);

    try {
      const res = await fetchSanka<Record<string, any>>(
        `${prefix}/server/${serverId}`
      );

      return String(res.data?.url || res.data?.embedUrl || '');
    } catch {
      const postRes = await fetchSanka<Record<string, any>>(
        `${prefix}/server/${serverId}`,
        { method: 'GET' }
      );

      return String(postRes.data?.url || postRes.data?.embedUrl || '');
    }
  },
};
