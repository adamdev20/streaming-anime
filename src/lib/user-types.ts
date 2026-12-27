import type { ApiError } from '@/lib/api';
import type { AnimeSource } from '@/services/animeApi';

/**
 * Bentuk data user dari Worker (`/api/auth/*`, `/api/profile`).
 * Field profil diratakan seperti pemakaian lama (profile.xp, profile.level, ...)
 * agar komponen lama cukup ganti sumber data.
 */
export interface UserProfile {
  id: string;
  email: string;
  username: string;
  avatar_url: string;
  xp: number;
  weekly_xp: number;
  level: number;
  total_episodes_watched: number;
  streak_days: number;
  last_watched_date: string | null;
  created_at: number;
}

/** Payload mentah `user` dari Worker sebelum diratakan. */
export interface ApiUser {
  id: string;
  email: string;
  username: string;
  created_at: number;
  profile: {
    avatar_url: string;
    xp: number;
    weekly_xp: number;
    level: number;
    total_episodes_watched: number;
    streak_days: number;
    last_watched_date: string | null;
  };
}

export interface WatchlistItem {
  source: AnimeSource;
  id: string;
  anime_slug: string;
  anime_title: string;
  poster_url: string | null;
  created_at: number;
}

export interface WatchHistoryItem {
  source: AnimeSource;
  id: string;
  anime_slug: string;
  anime_title: string;
  poster_url: string | null;
  episode_slug: string;
  episode_number: string;
  updated_at: number;
}

export interface CustomListItem {
  source: AnimeSource;
  id: string;
  list_id: string;
  anime_slug: string;
  anime_title: string;
  poster_url: string | null;
  added_at: number;
}

export interface CustomList {
  id: string;
  title: string;
  description: string | null;
  created_at: number;
  items: CustomListItem[];
}

export interface EpisodeComment {
  id: string;
  content: string;
  is_spoiler: number | boolean;
  created_at: number;
  username: string;
  avatar_url: string | null;
  level: number;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  avatar_url: string | null;
  xp: number;
  weekly_xp: number;
  level: number;
}

export interface LeaderboardResult {
  mode: 'all' | 'weekly';
  leaders: LeaderboardEntry[];
}

export interface XpClaimResult {
  claimed: boolean;
  message?: string;
  xp_gained?: number;
  new_xp?: number;
  new_level?: number;
  leveled_up?: boolean;
  streak_days?: number;
}

export interface WatchProgressInput {
  source: AnimeSource;
  animeId: string;
  animeTitle: string;
  posterUrl: string;
  episodeId: string;
  episodeNumber: string;
}

export interface MediaRefInput {
  source: AnimeSource;
  animeId: string;
  title: string;
  poster: string;
}

export type { AnimeSource, ApiError };

/** Ratakan `user` dari Worker ke bentuk profil lama. */
export function flattenUser(user: ApiUser): UserProfile {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    avatar_url: user.profile?.avatar_url || '',
    xp: user.profile?.xp ?? 0,
    weekly_xp: user.profile?.weekly_xp ?? 0,
    level: user.profile?.level ?? 1,
    total_episodes_watched: user.profile?.total_episodes_watched ?? 0,
    streak_days: user.profile?.streak_days ?? 0,
    last_watched_date: user.profile?.last_watched_date ?? null,
    created_at: user.created_at,
  };
}

const RANK_TIERS: Array<{
  minLevel: number;
  title: string;
  ringClass: string;
  badgeClass: string;
}> = [
  {
    minLevel: 50,
    title: 'Legenda',
    ringClass: 'ring-2 ring-amber-400',
    badgeClass: 'bg-amber-400/15 text-amber-300 border-amber-400/40',
  },
  {
    minLevel: 30,
    title: 'Master',
    ringClass: 'ring-2 ring-fuchsia-400',
    badgeClass: 'bg-fuchsia-400/15 text-fuchsia-300 border-fuchsia-400/40',
  },
  {
    minLevel: 15,
    title: 'Ahli',
    ringClass: 'ring-2 ring-sky-400',
    badgeClass: 'bg-sky-400/15 text-sky-300 border-sky-400/40',
  },
  {
    minLevel: 5,
    title: 'Penonton Setia',
    ringClass: 'ring-2 ring-emerald-400',
    badgeClass: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/40',
  },
  {
    minLevel: 1,
    title: 'Pemula',
    ringClass: 'ring-2 ring-slate-400',
    badgeClass: 'bg-slate-400/15 text-slate-300 border-slate-400/40',
  },
];

export function getRankTier(level: number) {
  const safeLevel = Number.isFinite(level) && level > 0 ? level : 1;
  return RANK_TIERS.find((tier) => safeLevel >= tier.minLevel) ?? RANK_TIERS[RANK_TIERS.length - 1];
}

/** Progres level mengikuti rumus Worker: level = floor(sqrt(xp / 100)) + 1. */
export function getLevelProgress(xp: number, level: number) {
  const safeXp = Number.isFinite(xp) && xp > 0 ? xp : 0;
  const safeLevel = Number.isFinite(level) && level > 0 ? level : 1;
  const currentLevelMinXp = (safeLevel - 1) ** 2 * 100;
  const nextLevelMinXp = safeLevel ** 2 * 100;
  const span = Math.max(1, nextLevelMinXp - currentLevelMinXp);
  const percent = Math.min(100, Math.max(0, ((safeXp - currentLevelMinXp) / span) * 100));
  return { nextLevelMinXp, percent };
}

/** Avatar preset dari Worker (`preset:<nama>`) dipetakan ke gradien lokal. */
const PRESET_GRADIENTS: Record<string, [string, string]> = {
  cherry: ['#fb7185', '#f43f5e'],
  ocean: ['#38bdf8', '#2563eb'],
  sunset: ['#fb923c', '#db2777'],
  forest: ['#4ade80', '#15803d'],
  grape: ['#c084fc', '#7c3aed'],
  mono: ['#a1a1aa', '#3f3f46'],
};

export const AVATAR_PRESETS = Object.keys(PRESET_GRADIENTS);

function presetSvg(name: string, username?: string): string {
  const [from, to] = PRESET_GRADIENTS[name] ?? PRESET_GRADIENTS.cherry;
  // Inisial nama pengguna; karakter XML dibuang agar SVG tetap valid.
  const label = (username?.replace(/[<>&]/g, '').trim() || name).slice(0, 1).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><text x="32" y="41" font-family="system-ui,sans-serif" font-size="28" font-weight="700" fill="#fff" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * Ubah `avatar_url` dari API menjadi src gambar yang bisa dirender:
 * preset → SVG lokal, https:// → apa adanya, kosong/invalid → preset default.
 */
export function resolveAvatarSrc(avatarUrl?: string | null, username?: string): string {
  const raw = String(avatarUrl ?? '').trim();
  if (raw.startsWith('preset:')) return presetSvg(raw.slice('preset:'.length), username);
  if (/^https:\/\//i.test(raw)) return raw;
  return presetSvg('cherry', username);
}
