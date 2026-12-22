import { requestStreamEnvelope } from '@/services/streamClient';
import type { AnimeSource, AnimeSummary } from './types';

/** Cache ringkas metadata anime dari daftar, dipakai saat detail tidak lengkap. */
export const animeMetaCache = new Map<string, AnimeSummary>();

export function providerFor(source: AnimeSource): 'otakudesu' | 'donghive' {
  return source === 'donghua' ? 'donghive' : 'otakudesu';
}

export function alternateSource(source: AnimeSource): AnimeSource {
  return source === 'donghua' ? 'anime' : 'donghua';
}

/** Panggil endpoint provider untuk sumber (anime/donghua) dan kembalikan envelope. */
export function fetchStream<T>(
  source: AnimeSource,
  action: string,
  params: Record<string, string | number | null | undefined> = {},
  options: { signal?: AbortSignal; cache?: RequestCache } = {}
) {
  return requestStreamEnvelope<T>(providerFor(source), action, params, options);
}
