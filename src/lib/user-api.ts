import { api } from '@/lib/api';
import type {
  ApiUser,
  CustomList,
  CustomListItem,
  EpisodeComment,
  LeaderboardResult,
  MediaRefInput,
  UserProfile,
  WatchHistoryItem,
  WatchlistItem,
  WatchProgressInput,
  XpClaimResult,
} from '@/lib/user-types';
import { flattenUser } from '@/lib/user-types';

/**
 * Drizzle mengembalikan baris dengan nama properti JS (camelCase), sedangkan
 * sebagian endpoint lain memakai alias snake_case. Normalizer ini menerima
 * keduanya supaya UI tidak bergantung pada detail penamaan kolom.
 */
type Raw = Record<string, unknown>;

function pick<T>(row: Raw, snake: string, camel: string, fallback: T): T {
  const value = row[snake] ?? row[camel];
  return (value === undefined || value === null ? fallback : value) as T;
}

const toSource = (row: Raw) => (row.source === 'donghua' ? 'donghua' : 'anime');

function normalizeWatchlistItem(row: Raw): WatchlistItem {
  return {
    id: String(pick(row, 'id', 'id', '')),
    source: toSource(row),
    anime_slug: String(pick(row, 'anime_slug', 'animeSlug', '')),
    anime_title: String(pick(row, 'anime_title', 'animeTitle', '')),
    poster_url: (pick(row, 'poster_url', 'posterUrl', null) as string | null) ?? null,
    created_at: Number(pick(row, 'created_at', 'createdAt', 0)),
  };
}

function normalizeHistoryItem(row: Raw): WatchHistoryItem {
  return {
    id: String(pick(row, 'id', 'id', '')),
    source: toSource(row),
    anime_slug: String(pick(row, 'anime_slug', 'animeSlug', '')),
    anime_title: String(pick(row, 'anime_title', 'animeTitle', '')),
    poster_url: (pick(row, 'poster_url', 'posterUrl', null) as string | null) ?? null,
    episode_slug: String(pick(row, 'episode_slug', 'episodeSlug', '')),
    episode_number: String(pick(row, 'episode_number', 'episodeNumber', '')),
    updated_at: Number(pick(row, 'updated_at', 'updatedAt', 0)),
  };
}

function normalizeListItem(row: Raw): CustomListItem {
  return {
    id: String(pick(row, 'id', 'id', '')),
    list_id: String(pick(row, 'list_id', 'listId', '')),
    source: toSource(row),
    anime_slug: String(pick(row, 'anime_slug', 'animeSlug', '')),
    anime_title: String(pick(row, 'anime_title', 'animeTitle', '')),
    poster_url: (pick(row, 'poster_url', 'posterUrl', null) as string | null) ?? null,
    added_at: Number(pick(row, 'added_at', 'addedAt', 0)),
  };
}

function normalizeList(row: Raw): CustomList {
  const rawItems = (row.items ?? row.custom_list_items ?? []) as Raw[];
  return {
    id: String(pick(row, 'id', 'id', '')),
    title: String(pick(row, 'title', 'title', '')),
    description: (pick(row, 'description', 'description', null) as string | null) ?? null,
    created_at: Number(pick(row, 'created_at', 'createdAt', 0)),
    items: rawItems.map(normalizeListItem),
  };
}

function normalizeComment(row: Raw): EpisodeComment {
  return {
    id: String(pick(row, 'id', 'id', '')),
    content: String(pick(row, 'content', 'content', '')),
    is_spoiler: Boolean(pick(row, 'is_spoiler', 'isSpoiler', false)),
    created_at: Number(pick(row, 'created_at', 'createdAt', 0)),
    username: String(pick(row, 'username', 'username', '')),
    avatar_url: (pick(row, 'avatar_url', 'avatarUrl', null) as string | null) ?? null,
    level: Number(pick(row, 'level', 'level', 1)),
  };
}

/** Semua endpoint user Worker dikumpulkan di sini; komponen hanya memanggil fungsi. */
export const userApi = {
  async me(): Promise<UserProfile> {
    const data = await api.get<{ user: ApiUser }>('/auth/me');
    return flattenUser(data.user);
  },

  async login(email: string, password: string): Promise<UserProfile> {
    const data = await api.post<{ user: ApiUser }>('/auth/login', { email, password });
    return flattenUser(data.user);
  },

  async register(email: string, username: string, password: string): Promise<UserProfile> {
    const data = await api.post<{ user: ApiUser }>('/auth/register', {
      email,
      username,
      password,
    });
    return flattenUser(data.user);
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },

  async updateProfile(input: { username?: string; avatar_url?: string }): Promise<UserProfile> {
    const data = await api.patch<{ user: ApiUser }>('/profile', input);
    return flattenUser(data.user);
  },

  async getWatchlist(): Promise<WatchlistItem[]> {
    const data = await api.get<{ items: Raw[] }>('/watchlist');
    return (data.items ?? []).map(normalizeWatchlistItem);
  },

  async isInWatchlist(animeSlug: string): Promise<boolean> {
    const data = await api.get<{ in_watchlist: boolean }>(
      `/watchlist/${encodeURIComponent(animeSlug)}`
    );
    return data.in_watchlist;
  },

  async addToWatchlist(item: MediaRefInput): Promise<boolean> {
    const data = await api.post<{ in_watchlist: boolean }>('/watchlist', {
      anime_slug: item.animeId,
      anime_title: item.title,
      poster_url: item.poster || null,
      source: item.source,
    });
    return data.in_watchlist;
  },

  async removeFromWatchlist(animeSlug: string): Promise<boolean> {
    const data = await api.delete<{ in_watchlist: boolean }>(
      `/watchlist/${encodeURIComponent(animeSlug)}`
    );
    return data.in_watchlist;
  },

  /** Tambah jika belum ada, hapus jika sudah ada. Mengembalikan status akhir. */
  async toggleWatchlist(item: MediaRefInput): Promise<boolean> {
    const inList = await userApi.isInWatchlist(item.animeId);
    if (inList) {
      await userApi.removeFromWatchlist(item.animeId);
      return false;
    }
    await userApi.addToWatchlist(item);
    return true;
  },

  async getWatchHistory(): Promise<WatchHistoryItem[]> {
    const data = await api.get<{ items: Raw[] }>('/history');
    return (data.items ?? []).map(normalizeHistoryItem);
  },

  async getHistoryForAnime(animeSlug: string): Promise<WatchHistoryItem | null> {
    const data = await api.get<{ item: Raw | null }>(`/history/${encodeURIComponent(animeSlug)}`);
    return data.item ? normalizeHistoryItem(data.item) : null;
  },

  async saveWatchProgress(input: WatchProgressInput): Promise<WatchHistoryItem | null> {
    const data = await api.put<{ item: Raw | null }>('/history', {
      anime_slug: input.animeId,
      anime_title: input.animeTitle,
      poster_url: input.posterUrl || null,
      source: input.source,
      episode_slug: input.episodeId,
      episode_number: input.episodeNumber,
    });
    return data.item ? normalizeHistoryItem(data.item) : null;
  },

  async claimEpisodeXp(animeSlug: string, episodeSlug: string): Promise<XpClaimResult> {
    return api.post<XpClaimResult>('/xp/claim', {
      anime_slug: animeSlug,
      episode_slug: episodeSlug,
    });
  },

  async getClaimedEpisodes(animeSlug: string): Promise<string[]> {
    const data = await api.get<{ episodes: string[] }>(
      `/xp/claims?anime_slug=${encodeURIComponent(animeSlug)}`
    );
    return data.episodes;
  },

  async getCustomLists(): Promise<CustomList[]> {
    const data = await api.get<{ lists: Raw[] }>('/lists');
    return (data.lists ?? []).map(normalizeList);
  },

  async createCustomList(title: string, description?: string): Promise<CustomList> {
    const data = await api.post<{ list: Raw }>('/lists', { title, description });
    return normalizeList(data.list);
  },

  async deleteCustomList(listId: string): Promise<void> {
    await api.delete(`/lists/${encodeURIComponent(listId)}`);
  },

  async addToCustomList(listId: string, item: MediaRefInput): Promise<void> {
    await api.post(`/lists/${encodeURIComponent(listId)}/items`, {
      anime_slug: item.animeId,
      anime_title: item.title,
      poster_url: item.poster || null,
      source: item.source,
    });
  },

  async removeFromCustomList(listId: string, itemId: string): Promise<void> {
    await api.delete(`/lists/${encodeURIComponent(listId)}/items/${encodeURIComponent(itemId)}`);
  },

  async getComments(episodeSlug: string): Promise<EpisodeComment[]> {
    const data = await api.get<{ comments: Raw[] }>(
      `/episodes/${encodeURIComponent(episodeSlug)}/comments`
    );
    return (data.comments ?? []).map(normalizeComment);
  },

  async postComment(
    episodeSlug: string,
    content: string,
    isSpoiler: boolean
  ): Promise<EpisodeComment> {
    const data = await api.post<{ comment: Raw }>(
      `/episodes/${encodeURIComponent(episodeSlug)}/comments`,
      { content, is_spoiler: isSpoiler }
    );
    return normalizeComment(data.comment);
  },

  async deleteComment(commentId: string): Promise<void> {
    await api.delete(`/comments/${encodeURIComponent(commentId)}`);
  },

  async getLeaderboard(mode: 'all' | 'weekly'): Promise<LeaderboardResult> {
    return api.get<LeaderboardResult>(`/leaderboard?mode=${mode}`);
  },
};
