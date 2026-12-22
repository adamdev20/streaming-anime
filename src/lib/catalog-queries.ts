import { queryOptions, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import {
  type AnimeDetail,
  type AnimeSource,
  animeApi,
  type EpisodeStreamData,
  type HomeResult,
  type ScheduleResult,
  type SearchResult,
} from '@/services/animeApi';

/**
 * Query katalog SnyderAPI. Semua halaman memakai key yang sama sehingga
 * Home, Search (katalog awal), dan prefetch berbagi satu cache.
 */
export const homeQueryOptions = (source: AnimeSource) =>
  queryOptions({
    queryKey: queryKeys.home(source),
    queryFn: () => animeApi.getHome(source),
    staleTime: 5 * 60_000,
  });

export const scheduleQueryOptions = (source: AnimeSource) =>
  queryOptions({
    queryKey: queryKeys.schedule(source),
    queryFn: () => animeApi.getSchedule(source),
    staleTime: 5 * 60_000,
  });

export const detailQueryOptions = (source: AnimeSource, animeId: string) =>
  queryOptions({
    queryKey: queryKeys.detail(source, animeId),
    queryFn: () => animeApi.getAnimeDetail(animeId, source),
    staleTime: 5 * 60_000,
  });

export const searchQueryOptions = (source: AnimeSource, query: string) =>
  queryOptions({
    queryKey: queryKeys.search(source, query),
    queryFn: () => animeApi.searchAnime(query, source),
    staleTime: 2 * 60_000,
  });

export const episodeQueryOptions = (source: AnimeSource, episodeId: string) =>
  queryOptions({
    queryKey: queryKeys.episode(source, episodeId),
    queryFn: () => animeApi.getEpisodeStream(episodeId, source),
    // Stream resolve memuat nonce/sesi sementara: jangan disajikan dari cache lama.
    staleTime: 60_000,
  });

export function useHome(source: AnimeSource) {
  return useQuery(homeQueryOptions(source));
}

export function useSchedule(source: AnimeSource) {
  return useQuery(scheduleQueryOptions(source));
}

export function useDetail(source: AnimeSource, animeId: string) {
  return useQuery(detailQueryOptions(source, animeId));
}

export function useSearch(source: AnimeSource, query: string) {
  return useQuery(searchQueryOptions(source, query.trim()));
}

export function useEpisode(source: AnimeSource, episodeId: string) {
  return useQuery(episodeQueryOptions(source, episodeId));
}

export type {
  AnimeDetail,
  AnimeSource,
  EpisodeStreamData,
  HomeResult,
  ScheduleResult,
  SearchResult,
};
