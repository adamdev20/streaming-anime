import { assertSafeId, getFriendlyErrorMessage } from '@/services/streamClient';
import { alternateSource, fetchStream } from './http';
import { extractSlugFromHref, normalizeMediaUrl, normalizeTitle } from './parse';
import { resolveServerEmbedUrl } from './resolver';
import { normalizeQualities, rankStreamServers, scoreStreamUrl } from './servers';
import type { AnimeSource, EpisodeStreamData } from './types';

/** Muat data episode + pilih server terbaik; opsional fallback ke provider lain. */
export async function fetchEpisodeStreamInternal(
  episodeId: string,
  source: AnimeSource,
  allowProviderFallback: boolean
): Promise<EpisodeStreamData> {
  const safeEpisodeId = assertSafeId(episodeId, 'episodeId');
  const res = await fetchStream<Record<string, any>>(source, 'episode', { id: safeEpisodeId });

  const rawData = res.data || {};
  const d = rawData.details || rawData.episode || rawData || {};
  const qualities = normalizeQualities(d);

  let streamUrl = normalizeMediaUrl(
    String(
      d.defaultStreamingUrl || d.stream_url || d.streamingUrl || d.embedUrl || d.main_url || ''
    )
  );

  let defaultServerId = '';
  let lastResolveError: unknown = null;
  let resolvedFromServer = false;

  // Selalu coba server prioritas dulu; link default hanya jadi cadangan.
  // Resolve kandidat satu per satu, tetapi lewati kandidat yang ternyata
  // mengarah ke host sering gagal (Mega/VidHide/Dailymotion) selama masih ada
  // kandidat lain yang lebih andal.
  if (qualities.length > 0) {
    const candidates = rankStreamServers(qualities).slice(0, 8);
    let selectedUrl = streamUrl;
    let selectedScore = streamUrl ? scoreStreamUrl(streamUrl) : -1;
    let selectedServerId = '';

    for (const candidate of candidates) {
      let altUrl = '';
      try {
        altUrl = await resolveServerEmbedUrl(
          candidate.serverId,
          source,
          candidate.directUrl,
          safeEpisodeId
        );
      } catch (error) {
        lastResolveError = error;
        continue;
      }
      if (!altUrl) continue;

      resolvedFromServer = true;
      lastResolveError = null;
      const candidateScore = scoreStreamUrl(altUrl);
      if (candidateScore >= selectedScore) {
        selectedUrl = altUrl;
        selectedScore = candidateScore;
        selectedServerId = candidate.serverId;
      }
      // Host andal atau netral: langsung pakai, tidak perlu resolve sisanya.
      if (candidateScore >= 5) break;
    }

    if (selectedServerId) {
      streamUrl = selectedUrl;
      defaultServerId = selectedServerId;
    }
  }

  // Fallback provider otomatis bila seluruh resolve server gagal.
  if (!resolvedFromServer && lastResolveError && allowProviderFallback) {
    const fallbackSource = alternateSource(source);
    try {
      const fallback = await fetchEpisodeStreamInternal(safeEpisodeId, fallbackSource, false);
      if (fallback.defaultStreamingUrl) {
        return {
          ...fallback,
          providerSource: fallbackSource,
        };
      }
    } catch {
      // Biarkan error asli dari provider utama yang dilaporkan.
    }
  }

  const prevEpisodeId =
    d.prevEpisode?.episodeId ||
    d.prevEpisode?.slug ||
    d.previous_episode?.slug ||
    d.nav?.prev?.slug ||
    extractSlugFromHref(d.prevEpisode?.sourceUrl || d.prevEpisode?.href || d.nav?.prev?.href) ||
    null;

  const nextEpisodeId =
    d.nextEpisode?.episodeId ||
    d.nextEpisode?.slug ||
    d.next_episode?.slug ||
    d.nav?.next?.slug ||
    extractSlugFromHref(d.nextEpisode?.sourceUrl || d.nextEpisode?.href || d.nav?.next?.href) ||
    null;

  return {
    title: normalizeTitle(d.title || d.episode, 'Episode'),
    animeId: String(
      d.animeId ||
        d.donghuaId ||
        d.anime?.slug ||
        d.donghua?.slug ||
        extractSlugFromHref(
          d.anime?.sourceUrl ||
            d.donghua?.sourceUrl ||
            d.anime?.otakudesuUrl ||
            d.donghua?.anichin_url
        ) ||
        ''
    ),
    defaultStreamingUrl: streamUrl,
    defaultServerId,
    qualities,
    prevEpisodeId,
    nextEpisodeId,
    meta: res.meta,
    providerSource: source,
    serverResolveError:
      !resolvedFromServer && lastResolveError ? getFriendlyErrorMessage(lastResolveError) : null,
  };
}
