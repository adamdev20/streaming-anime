import type { AnimeSource } from '@/services/animeApi';

export type { AnimeSource };

export const SOURCE_STORAGE_KEY = 'snyder:source';

export function isSource(value: string | undefined | null): value is AnimeSource {
  return value === 'anime' || value === 'donghua';
}

/** Katalog terakhir yang dibuka (dipakai untuk "/" dan tombol kembali). */
export function storedSource(): AnimeSource {
  try {
    const value = localStorage.getItem(SOURCE_STORAGE_KEY) || undefined;
    return isSource(value) ? value : 'anime';
  } catch {
    return 'anime';
  }
}

export function storeSource(source: AnimeSource): void {
  try {
    localStorage.setItem(SOURCE_STORAGE_KEY, source);
  } catch {
    // Abaikan (mode private / storage penuh).
  }
}

const sourceLabels: Record<AnimeSource, string> = { anime: 'Anime', donghua: 'Donghua' };

export function sourceLabel(source: AnimeSource): string {
  return sourceLabels[source];
}
