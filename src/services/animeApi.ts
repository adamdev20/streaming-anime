import { fetchStreamProviders, StreamApiError } from '@/services/streamClient';

export type { StreamMeta, StreamProviderInfo } from '@/services/streamClient';
export {
  getFriendlyErrorMessage,
  isStreamApiError,
  StreamApiError,
  toProxyUrl,
} from '@/services/streamClient';
export * from './anime/servers';
export * from './anime/types';

import { assertSafeId } from '@/services/streamClient';
import { createPosterFetcher } from './anime/assets';
import { fetchEpisodeStreamInternal } from './anime/episode';
import { animeMetaCache, fetchStream } from './anime/http';
import {
  extractSlugFromHref,
  extractSynopsisParagraphs,
  normalizeAnimeList,
  normalizePagination,
  normalizePosterUrl,
  normalizeTitle,
  pickListRaw,
  pickSourceUrl,
} from './anime/parse';
import { resolveServerEmbedUrl } from './anime/resolver';
import type {
  AnimeDetail,
  AnimeSource,
  EpisodeStreamData,
  HomeResult,
  ListResult,
  ProvidersResult,
  ScheduleDay,
  ScheduleResult,
  SearchResult,
} from './anime/types';
// Jadwal hanya berisi judul + id, jadi poster diambil dari detail (maks. 3 sekaligus).
export const fetchPoster = createPosterFetcher((animeId, source) =>
  animeApi.getAnimeDetail(animeId, source)
);
const emptyMeta = () => ({
  cached: false,
  stale: false,
  staleReason: null,
  cacheTtl: null,
  fetchedAt: null,
});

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
        group.animeList || group.donghuaList || group.anime_list || group.donghua_list || []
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

  searchAnime: async (query: string, source: AnimeSource = 'anime'): Promise<SearchResult> => {
    const q = query.trim();
    if (!q) {
      throw new StreamApiError('VALIDATION_ERROR', 'Kata kunci pencarian wajib diisi.');
    }

    let res: Awaited<ReturnType<typeof fetchStream<Record<string, any>>>>;
    try {
      res = await fetchStream<Record<string, any>>(source, 'search', { q });
    } catch (error) {
      if (!(error instanceof StreamApiError) || error.code !== 'NOT_FOUND') throw error;
      return { list: [], pagination: null, query: q, meta: emptyMeta() };
    }
    const d = res.data || {};
    const listRaw = pickListRaw(d, ['animeList', 'donghuaList', 'search_results']);

    return {
      list: normalizeAnimeList(listRaw),
      pagination: normalizePagination(res.legacy.pagination ?? d.pagination),
      query: res.legacy.query ?? q,
      meta: res.meta,
    };
  },

  getAnimeDetail: async (animeId: string, source: AnimeSource = 'anime'): Promise<AnimeDetail> => {
    const safeAnimeId = assertSafeId(animeId, 'animeId');
    const cached = animeMetaCache.get(safeAnimeId);
    let res = await fetchStream<Record<string, any>>(source, 'detail', {
      id: safeAnimeId,
    });

    // Donghive: slug episode (â€¦-episode-172-â€¦) hanya punya satu episode dan
    // tanpa sinopsis. API lama masih membalas halaman episode itu, jadi cari
    // slug seri induk lalu muat detail seri penuh.
    const looksLikeEpisode = /-episode-\d+/i.test(safeAnimeId);
    const rawEpisodeCount = (res.data?.details ?? res.data)?.episodeList;
    const episodeCount = Array.isArray(rawEpisodeCount) ? rawEpisodeCount.length : -1;
    if (looksLikeEpisode && episodeCount <= 1) {
      const seriesSlug = await fetchStream<Record<string, any>>(source, 'episode', {
        id: safeAnimeId,
      })
        .then((epRes) => String((epRes.data?.details ?? epRes.data)?.animeId || ''))
        .catch(() => '');
      if (seriesSlug && seriesSlug !== safeAnimeId) {
        res = await fetchStream<Record<string, any>>(source, 'detail', {
          id: seriesSlug,
        });
      }
    }

    const d = res.data?.details || res.data?.anime || res.data?.donghua || res.data || {};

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

    const synopsisParagraphList = extractSynopsisParagraphs(d.synopsis || d.description);

    const episodeList = rawEpisodes
      .map((ep: Record<string, unknown>) => {
        const rawTitle = normalizeTitle(ep.title || ep.episode, 'Episode');
        const title = /^\d+(?:\.\d+)?$/.test(rawTitle) ? `Episode ${rawTitle}` : rawTitle;

        return {
          title,
          episodeId: String(
            ep.episodeId ||
              ep.slug ||
              ep.id ||
              extractSlugFromHref(ep.sourceUrl || ep.href || ep.otakudesuUrl || ep.anichin_url) ||
              ''
          ),
          sourceUrl: pickSourceUrl(ep),
        };
      })
      // Entri "pembatas-episode-..." dari Otakudesu adalah placeholder divisi
      // (mis. "Episode 1-900 dalam proses") dan tidak bisa dibuka (502).
      .filter(
        (ep: { episodeId: string }) => Boolean(ep.episodeId) && !/^pembatas-/i.test(ep.episodeId)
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

      status: d.status || cached?.status ? String(d.status || cached?.status) : undefined,

      studios: d.studios || d.studio ? String(d.studios || d.studio) : undefined,

      aired:
        d.aired || d.release_date || d.released
          ? String(d.aired || d.release_date || d.released)
          : undefined,

      episodes: !Array.isArray(d.episodes)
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
    return fetchEpisodeStreamInternal(episodeId, source);
  },

  getServerEmbedUrl: async (
    serverId: string,
    source: AnimeSource = 'anime',
    directUrl?: string,
    episodeId?: string
  ): Promise<string> => {
    return resolveServerEmbedUrl(serverId, source, directUrl, episodeId);
  },
};
