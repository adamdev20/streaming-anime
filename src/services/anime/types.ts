import type { StreamMeta, StreamProviderInfo } from '@/services/streamClient';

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
