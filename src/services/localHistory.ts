import type { AnimeSource } from '@/services/animeApi';

export interface LocalWatchEntry {
  source: AnimeSource;
  animeId: string;
  animeTitle: string;
  posterUrl: string;
  episodeId: string;
  episodeTitle: string;
  episodeNumber?: string;
  updatedAt: number;
}

const STORAGE_KEY = 'snyder:local-watch-history:v1';
const MAX_ENTRIES = 50;
export const LOCAL_HISTORY_EVENT = 'snyder:local-history-updated';

function isValidEntry(value: unknown): value is LocalWatchEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    (entry.source === 'anime' || entry.source === 'donghua') &&
    typeof entry.episodeId === 'string' &&
    entry.episodeId.length > 0 &&
    typeof entry.animeId === 'string' &&
    typeof entry.animeTitle === 'string' &&
    typeof entry.posterUrl === 'string' &&
    typeof entry.updatedAt === 'number'
  );
}

function readEntries(): LocalWatchEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEntry);
  } catch {
    return [];
  }
}

function writeEntries(entries: LocalWatchEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
  } catch {
    // Abaikan storage penuh / mode private.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(LOCAL_HISTORY_EVENT));
  }
}

export function getLocalWatchHistory(): LocalWatchEntry[] {
  return readEntries().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getLocalHistoryForAnime(
  source: AnimeSource,
  animeId: string
): LocalWatchEntry | null {
  if (!animeId) return null;
  return (
    getLocalWatchHistory().find(
      (entry) => entry.source === source && entry.animeId === animeId
    ) ?? null
  );
}

export function getLastWatched(): LocalWatchEntry | null {
  return getLocalWatchHistory()[0] ?? null;
}

export function saveLocalWatchEntry(
  entry: Omit<LocalWatchEntry, 'updatedAt'> & { updatedAt?: number }
): LocalWatchEntry {
  const next: LocalWatchEntry = {
    ...entry,
    episodeTitle: entry.episodeTitle || entry.episodeNumber || 'Episode',
    updatedAt: entry.updatedAt ?? Date.now(),
  };

  const filtered = readEntries().filter((existing) => {
    const sameAnime =
      Boolean(next.animeId) &&
      existing.source === next.source &&
      existing.animeId === next.animeId;
    const sameEpisode =
      existing.source === next.source && existing.episodeId === next.episodeId;
    return !sameAnime && !sameEpisode;
  });

  const nextEntries = [next, ...filtered].sort((a, b) => b.updatedAt - a.updatedAt);
  writeEntries(nextEntries);
  return next;
}

export function subscribeLocalHistory(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === STORAGE_KEY) callback();
  };
  window.addEventListener(LOCAL_HISTORY_EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(LOCAL_HISTORY_EVENT, callback);
    window.removeEventListener('storage', onStorage);
  };
}
