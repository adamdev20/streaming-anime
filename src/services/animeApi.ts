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

// Demo fallback catalog when wajik-anime-api server is not yet connected
const DEMO_ANIME: AnimeSummary[] = [
  {
    title: 'Solo Leveling Season 2: Arise from the Shadow',
    poster: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=600&q=80',
    episodes: '13',
    animeId: 'solo-leveling-s2-sub-indo',
    latestReleaseDate: 'Minggu',
    releaseDay: 'Minggu',
    score: '8.92',
    status: 'Ongoing',
  },
  {
    title: 'Dr. Stone: Science Future',
    poster: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80',
    episodes: '12',
    animeId: 'dr-stone-science-future-sub-indo',
    latestReleaseDate: 'Kamis',
    releaseDay: 'Kamis',
    score: '8.65',
    status: 'Ongoing',
  },
  {
    title: 'Frieren: Beyond Journey’s End',
    poster: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=600&q=80',
    episodes: '28',
    animeId: 'sousou-no-frieren-sub-indo',
    latestReleaseDate: 'Tamat',
    releaseDay: "Jum'at",
    score: '9.34',
    status: 'Completed',
  },
  {
    title: 'Dandadan',
    poster: 'https://images.unsplash.com/photo-1618336753974-aae8e04506aa?auto=format&fit=crop&w=600&q=80',
    episodes: '12',
    animeId: 'dandadan-sub-indo',
    latestReleaseDate: 'Tamat',
    releaseDay: "Jum'at",
    score: '8.78',
    status: 'Completed',
  },
  {
    title: 'Jujutsu Kaisen Season 2',
    poster: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=600&q=80',
    episodes: '23',
    animeId: 'jujutsu-kaisen-s2-sub-indo',
    latestReleaseDate: 'Tamat',
    releaseDay: 'Kamis',
    score: '8.85',
    status: 'Completed',
  },
  {
    title: 'Shangri-La Frontier Season 2',
    poster: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=600&q=80',
    episodes: '25',
    animeId: 'shangri-la-frontier-s2-sub-indo',
    latestReleaseDate: 'Minggu',
    releaseDay: 'Minggu',
    score: '8.41',
    status: 'Ongoing',
  },
];

async function fetchWajik<T>(path: string): Promise<WajikResponse<T>> {
  const res = await fetch(`${API_PREFIX}${path}`);
  if (!res.ok) {
    throw new Error(`API Error (${res.status}): Gagal memuat ${path}`);
  }
  return res.json();
}

export const animeApi = {
  isDemoMode: false,

  getHome: async (source: AnimeSource = 'otakudesu') => {
    try {
      const res = await fetchWajik<{
        ongoing?: { animeList: AnimeSummary[] };
        completed?: { animeList: AnimeSummary[] };
        animeList?: AnimeSummary[];
      }>(`/${source}/home`);

      animeApi.isDemoMode = false;
      return {
        ongoing: res.data?.ongoing?.animeList || res.data?.animeList || [],
        completed: res.data?.completed?.animeList || [],
      };
    } catch {
      animeApi.isDemoMode = true;
      return {
        ongoing: DEMO_ANIME.filter((a) => a.status === 'Ongoing'),
        completed: DEMO_ANIME.filter((a) => a.status === 'Completed'),
      };
    }
  },

  getOngoing: async (source: AnimeSource = 'otakudesu', page = 1) => {
    try {
      const res = await fetchWajik<{ animeList: AnimeSummary[] }>(
        `/${source}/ongoing?page=${page}`
      );
      return { list: res.data?.animeList || [], pagination: res.pagination };
    } catch {
      return { list: DEMO_ANIME.filter((a) => a.status === 'Ongoing'), pagination: undefined };
    }
  },

  getCompleted: async (source: AnimeSource = 'otakudesu', page = 1) => {
    try {
      const res = await fetchWajik<{ animeList: AnimeSummary[] }>(
        `/${source}/completed?page=${page}`
      );
      return { list: res.data?.animeList || [], pagination: res.pagination };
    } catch {
      return { list: DEMO_ANIME.filter((a) => a.status === 'Completed'), pagination: undefined };
    }
  },

  getSchedule: async (source: AnimeSource = 'otakudesu') => {
    try {
      const res = await fetchWajik<{
        days?: { day: string; animeList: AnimeSummary[] }[];
      }>(`/${source}/schedule`);
      return res.data?.days || [];
    } catch {
      return [
        { day: 'Senin', animeList: [DEMO_ANIME[1]] },
        { day: 'Selasa', animeList: [DEMO_ANIME[3]] },
        { day: 'Rabu', animeList: [DEMO_ANIME[4]] },
        { day: 'Kamis', animeList: [DEMO_ANIME[1], DEMO_ANIME[4]] },
        { day: "Jum'at", animeList: [DEMO_ANIME[2], DEMO_ANIME[3]] },
        { day: 'Sabtu', animeList: [DEMO_ANIME[5]] },
        { day: 'Minggu', animeList: [DEMO_ANIME[0], DEMO_ANIME[5]] },
      ];
    }
  },

  searchAnime: async (query: string, source: AnimeSource = 'otakudesu') => {
    try {
      const res = await fetchWajik<{ animeList: AnimeSummary[] }>(
        `/${source}/search?q=${encodeURIComponent(query)}`
      );
      return res.data?.animeList || [];
    } catch {
      const q = query.toLowerCase();
      return DEMO_ANIME.filter((a) => a.title.toLowerCase().includes(q));
    }
  },

  getAnimeDetail: async (
    animeId: string,
    source: AnimeSource = 'otakudesu'
  ): Promise<AnimeDetail> => {
    try {
      const res = await fetchWajik<Record<string, unknown>>(`/${source}/anime/${animeId}`);
      const d = res.data || {};
      const rawSynopsis = d.synopsis as { paragraphs?: string[] } | string | undefined;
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
        episodes: d.episodes as string | number | undefined,
        synopsis: synopsisText,
        genres: (d.genreList as { title: string; genreId: string }[]) || [],
        episodeList: (d.episodeList as { title: string; episodeId: string }[]) || [],
      };
    } catch {
      const demo = DEMO_ANIME.find((a) => a.animeId === animeId) || DEMO_ANIME[0];
      const epCount = Number(demo.episodes) || 12;
      return {
        title: demo.title,
        poster: demo.poster,
        japanese: 'アニメ・タイトル',
        score: demo.score || '8.80',
        status: demo.status || 'Ongoing',
        studios: 'A-1 Pictures / MAPPA',
        aired: '2026',
        episodes: epCount,
        synopsis:
          'Mode Preview Aktif: Hubungkan ANIME_API_BASE_URL (wajik-anime-api) di Cloudflare Pages untuk memuat katalog real-time dari Otakudesu, Kuramanime, dan Oploverz.',
        genres: [
          { title: 'Action', genreId: 'action' },
          { title: 'Fantasy', genreId: 'fantasy' },
          { title: 'Adventure', genreId: 'adventure' },
        ],
        episodeList: Array.from({ length: epCount }, (_, i) => ({
          title: `Episode ${epCount - i}`,
          episodeId: `${demo.animeId}-episode-${epCount - i}`,
        })),
      };
    }
  },

  getEpisodeStream: async (
    episodeId: string,
    source: AnimeSource = 'otakudesu'
  ): Promise<EpisodeStreamData> => {
    try {
      const res = await fetchWajik<Record<string, unknown>>(`/${source}/episode/${episodeId}`);
      const d = res.data || {};
      const serverObj = d.server as { qualities?: StreamQuality[] } | undefined;
      const prevEp = d.prevEpisode as { episodeId?: string } | null | undefined;
      const nextEp = d.nextEpisode as { episodeId?: string } | null | undefined;

      return {
        title: String(d.title || 'Episode'),
        animeId: String(d.animeId || ''),
        defaultStreamingUrl: String(d.defaultStreamingUrl || ''),
        qualities: serverObj?.qualities || [],
        prevEpisodeId: prevEp?.episodeId || null,
        nextEpisodeId: nextEp?.episodeId || null,
      };
    } catch {
      const match = episodeId.match(/^(.*)-episode-(\d+)$/);
      const baseAnimeId = match ? match[1] : 'solo-leveling-s2-sub-indo';
      const epNum = match ? Number(match[2]) : 1;
      return {
        title: `Episode ${epNum} Subtitle Indonesia`,
        animeId: baseAnimeId,
        defaultStreamingUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=0',
        qualities: [
          {
            title: '480p',
            serverList: [
              { title: 'Vidhide', serverId: 'demo-480-1' },
              { title: 'Pdrain', serverId: 'demo-480-2' },
            ],
          },
          {
            title: '720p',
            serverList: [
              { title: 'Vidhide HD', serverId: 'demo-720-1' },
              { title: 'Filedon', serverId: 'demo-720-2' },
            ],
          },
          {
            title: '1080p',
            serverList: [{ title: 'Krakenfiles FHD', serverId: 'demo-1080-1' }],
          },
        ],
        prevEpisodeId: epNum > 1 ? `${baseAnimeId}-episode-${epNum - 1}` : null,
        nextEpisodeId: epNum < 12 ? `${baseAnimeId}-episode-${epNum + 1}` : null,
      };
    }
  },

  getServerEmbedUrl: async (
    serverId: string,
    source: AnimeSource = 'otakudesu'
  ): Promise<string> => {
    try {
      const res = await fetchWajik<{ url?: string }>(`/${source}/server/${serverId}`);
      return res.data?.url || '';
    } catch {
      return 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=0';
    }
  },
};
