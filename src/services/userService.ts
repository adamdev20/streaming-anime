import { supabase } from '../lib/supabase';

export interface UserProfile {
  id: string;
  username: string;
  avatar_url: string;
  xp: number;
  weekly_xp: number;
  level: number;
  total_episodes_watched: number;
  streak_days: number;
}

export interface WatchHistoryItem {
  id: string;
  anime_slug: string;
  anime_title: string;
  poster_url: string;
  episode_slug: string;
  episode_number: string;
  updated_at: string;
}

export interface WatchlistItem {
  id: string;
  anime_slug: string;
  anime_title: string;
  poster_url: string;
  created_at: string;
}

export interface CustomList {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  custom_list_items?: {
    id: string;
    anime_slug: string;
    anime_title: string;
    poster_url: string;
  }[];
}

export interface RankTier {
  title: string;
  ringClass: string;
  badgeClass: string;
}

export function getRankTier(level: number): RankTier {
  if (level >= 50) {
    return {
      title: 'Anime Monarch',
      ringClass: 'ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.7)]',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    };
  }
  if (level >= 31) {
    return {
      title: 'Grand Master',
      ringClass: 'ring-2 ring-purple-400 shadow-[0_0_16px_rgba(192,132,252,0.5)]',
      badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
    };
  }
  if (level >= 16) {
    return {
      title: 'S-Rank Otaku',
      ringClass: 'ring-2 ring-[#f47521] shadow-[0_0_15px_rgba(244,117,33,0.55)]',
      badgeClass: 'bg-[#f47521]/20 text-orange-300 border-[#f47521]/40',
    };
  }
  if (level >= 6) {
    return {
      title: 'Binge Striker',
      ringClass: 'ring-2 ring-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.45)]',
      badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
    };
  }
  return {
    title: 'Rookie Watcher',
    ringClass: 'ring-1 ring-white/30',
    badgeClass: 'bg-white/10 text-slate-300 border-white/20',
  };
}

export function getLevelProgress(xp: number, level: number) {
  const currentLevelMinXp = Math.pow(level - 1, 2) * 100;
  const nextLevelMinXp = Math.pow(level, 2) * 100;
  const progress = ((xp - currentLevelMinXp) / (nextLevelMinXp - currentLevelMinXp)) * 100;
  return {
    currentLevelMinXp,
    nextLevelMinXp,
    percent: Math.min(100, Math.max(0, Math.round(progress))),
  };
}

function normalizeProfile(
  userId: string,
  row?: Record<string, any> | null,
  authUser?: { email?: string; user_metadata?: Record<string, any> } | null
): UserProfile {
  const meta = authUser?.user_metadata || {};
  const fallbackName =
    row?.username ||
    row?.display_name ||
    row?.full_name ||
    meta.username ||
    meta.full_name ||
    (authUser?.email ? authUser.email.split('@')[0] : 'AnimeWatcher');

  const fallbackAvatar =
    row?.avatar_url ||
    meta.avatar_url ||
    `https://api.dicebear.com/9.x/avataaars/svg?seed=${userId}`;

  return {
    id: userId,
    username: String(fallbackName),
    avatar_url: String(fallbackAvatar),
    xp: Number(row?.xp ?? 0),
    weekly_xp: Number(row?.weekly_xp ?? 0),
    level: Math.max(1, Number(row?.level ?? 1)),
    total_episodes_watched: Number(row?.total_episodes_watched ?? 0),
    streak_days: Number(row?.streak_days ?? 0),
  };
}

export const userService = {
  getProfile: async (userId: string): Promise<UserProfile | null> => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (data) {
      return normalizeProfile(userId, data);
    }

    // Jika baris belum ada di tabel profiles, ambil dari sesi Auth & buat otomatis
    const { data: authData } = await supabase.auth.getUser();
    const authUser = authData?.user?.id === userId ? authData.user : null;
    const fallbackProfile = normalizeProfile(userId, null, authUser);

    try {
      await supabase.from('profiles').upsert(
        {
          id: userId,
          username: fallbackProfile.username,
          avatar_url: fallbackProfile.avatar_url,
          xp: 0,
          weekly_xp: 0,
          level: 1,
          total_episodes_watched: 0,
          streak_days: 0,
        },
        { onConflict: 'id' }
      );
    } catch {
      // Tetap kembalikan fallbackProfile agar sesi login tidak terblokir
    }

    return fallbackProfile;
  },

  updateProfile: async (userId: string, updates: { username?: string; avatar_url?: string }) => {
    const { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          id: userId,
          ...updates,
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (error) throw error;
    return normalizeProfile(userId, data);
  },

  uploadAvatar: async (userId: string, file: File): Promise<string> => {
    if (file.size > 2 * 1024 * 1024) {
      throw new Error('Ukuran file maksimal 2MB');
    }
    const ext = file.name.split('.').pop() || 'png';
    const filePath = `${userId}/avatar_${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, { upsert: true });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
    await userService.updateProfile(userId, { avatar_url: data.publicUrl });
    return data.publicUrl;
  },

  getWatchHistory: async (userId: string): Promise<WatchHistoryItem[]> => {
    const { data } = await supabase
      .from('watch_history')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    return (data as WatchHistoryItem[]) || [];
  },

  getHistoryForAnime: async (
    userId: string,
    animeId: string
  ): Promise<WatchHistoryItem | null> => {
    const { data } = await supabase
      .from('watch_history')
      .select('*')
      .eq('user_id', userId)
      .eq('anime_slug', animeId)
      .maybeSingle();
    return data as WatchHistoryItem | null;
  },

  getClaimedEpisodesForAnime: async (userId: string, animeId: string): Promise<string[]> => {
    const { data } = await supabase
      .from('episode_xp_claims')
      .select('episode_slug')
      .eq('user_id', userId)
      .eq('anime_slug', animeId);
    return (data || []).map((row: { episode_slug: string }) => row.episode_slug);
  },

  saveWatchProgress: async (payload: {
    userId: string;
    animeId: string;
    animeTitle: string;
    posterUrl: string;
    episodeId: string;
    episodeNumber: string;
  }) => {
    await supabase.from('watch_history').upsert(
      {
        user_id: payload.userId,
        anime_slug: payload.animeId,
        anime_title: payload.animeTitle,
        poster_url: payload.posterUrl,
        episode_slug: payload.episodeId,
        episode_number: payload.episodeNumber,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,anime_slug' }
    );
  },

  claimEpisodeXp: async (animeId: string, episodeId: string) => {
    const { data, error } = await supabase.rpc('claim_episode_xp', {
      p_anime_slug: animeId,
      p_episode_slug: episodeId,
    });
    if (error) throw error;
    return data as {
      claimed: boolean;
      xp_gained?: number;
      new_xp?: number;
      new_level?: number;
      leveled_up?: boolean;
      streak_days?: number;
    };
  },

  getLeaderboard: async (mode: 'all' | 'weekly' = 'all'): Promise<UserProfile[]> => {
    const orderCol = mode === 'weekly' ? 'weekly_xp' : 'xp';
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order(orderCol, { ascending: false })
      .limit(100);
    return ((data as Record<string, any>[]) || []).map((row) =>
      normalizeProfile(row.id, row)
    );
  },

  getWatchlist: async (userId: string): Promise<WatchlistItem[]> => {
    const { data } = await supabase
      .from('watchlist')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    return (data as WatchlistItem[]) || [];
  },

  isInWatchlist: async (userId: string, animeId: string): Promise<boolean> => {
    const { data } = await supabase
      .from('watchlist')
      .select('id')
      .eq('user_id', userId)
      .eq('anime_slug', animeId)
      .maybeSingle();
    return Boolean(data);
  },

  toggleWatchlist: async (
    userId: string,
    anime: { animeId: string; title: string; poster: string }
  ) => {
    const { data: existing } = await supabase
      .from('watchlist')
      .select('id')
      .eq('user_id', userId)
      .eq('anime_slug', anime.animeId)
      .maybeSingle();

    if (existing) {
      await supabase.from('watchlist').delete().eq('id', existing.id);
      return false;
    }
    await supabase.from('watchlist').insert({
      user_id: userId,
      anime_slug: anime.animeId,
      anime_title: anime.title,
      poster_url: anime.poster,
    });
    return true;
  },

  // Custom Lists (Crunchylists)
  getCustomLists: async (userId: string): Promise<CustomList[]> => {
    const { data } = await supabase
      .from('custom_lists')
      .select('*, custom_list_items(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    return (data as CustomList[]) || [];
  },

  createCustomList: async (userId: string, title: string, description?: string) => {
    const { data, error } = await supabase
      .from('custom_lists')
      .insert({ user_id: userId, title, description: description || null })
      .select()
      .single();
    if (error) throw error;
    return data as CustomList;
  },

  deleteCustomList: async (listId: string) => {
    await supabase.from('custom_lists').delete().eq('id', listId);
  },

  addAnimeToCustomList: async (
    listId: string,
    anime: { animeId: string; title: string; poster: string }
  ) => {
    const { error } = await supabase.from('custom_list_items').upsert(
      {
        list_id: listId,
        anime_slug: anime.animeId,
        anime_title: anime.title,
        poster_url: anime.poster,
      },
      { onConflict: 'list_id,anime_slug' }
    );
    if (error) throw error;
  },

  removeAnimeFromCustomList: async (itemId: string) => {
    await supabase.from('custom_list_items').delete().eq('id', itemId);
  },
};
