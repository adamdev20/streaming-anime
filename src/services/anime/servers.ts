import type { StreamQuality, StreamServer } from './types';

/** Host/player yang terbukti bisa diputar atau sering gagal (berdasarkan pengujian). */
const RELIABLE_STREAM_HOST_PATTERNS = [
  /(^|\.)desustream\.net$/i,
  /(^|\.)cdn\.odcloud\.net$/i,
  /(^|\.)archive\.org$/i,
  /(^|\.)filedon\.co$/i,
  /(^|\.)mp4upload\.com$/i,
  /(^|\.)d\.tube$/i,
  /(^|\.)googlevideo\.com$/i,
];

const FRAGILE_STREAM_HOST_PATTERNS = [
  /(^|\.)mega\.nz$/i,
  /(^|\.)mega\.co\.nz$/i,
  /(^|\.)vidhide/i,
  /(^|\.)vidhigh/i,
  /(^|\.)vidplay/i,
  /(^|\.)abyss/i,
  /(^|\.)dailymotion\.com$/i,
  /(^|\.)dai\.ly$/i,
  /(^|\.)odysee\.com$/i,
  /(^|\.)yourupload\.com$/i,
  /(^|\.)desudrive\.com$/i,
];

const FRAGILE_TITLE_PATTERN =
  /mega|vidhide|vidhigh|vidplay|dailymotion|odysee|yourupload|abyss|desudrive/i;

function extractUrlHostname(raw: string): string {
  if (!raw) return '';
  try {
    const normalized = raw.startsWith('//') ? `https:${raw}` : raw;
    return new URL(normalized).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Skor keandalan URL embed/hasil resolve server:
 * - 10: host yang terbukti bisa diputar (DesuStream, MP4Upload, DTube, dll.)
 * - 5: host netral/belum dikenal
 * - 1: host yang sering gagal (Mega, VidHide, Dailymotion, Odysee, YouUpload)
 */
export function scoreStreamUrl(url: string): number {
  const host = extractUrlHostname(url);
  if (!host) return 0;
  if (FRAGILE_STREAM_HOST_PATTERNS.some((pattern) => pattern.test(host))) return 1;
  if (RELIABLE_STREAM_HOST_PATTERNS.some((pattern) => pattern.test(host))) return 10;
  return 5;
}

export function isFragileStreamUrl(url: string): boolean {
  const score = scoreStreamUrl(url);
  return score > 0 && score < 5;
}

export function getStreamHostname(url: string): string {
  return extractUrlHostname(url);
}

function mapServerItem(items: Record<string, any>, idx: number): StreamServer {
  const directUrl =
    typeof items.url === 'string' && /^https?:\/\//i.test(items.url)
      ? items.url
      : typeof items.embedUrl === 'string' && /^https?:\/\//i.test(items.embedUrl)
        ? items.embedUrl
        : typeof items.directUrl === 'string' && /^https?:\/\//i.test(items.directUrl)
          ? items.directUrl
          : typeof items.src === 'string' && /^https?:\/\//i.test(items.src)
            ? items.src
            : undefined;

  const serverId = String(
    items.serverId ||
      items.id ||
      items.slug ||
      extractSlug(items.href) ||
      (directUrl ? `direct-${idx}-${items.title || items.name || 'srv'}` : '')
  );

  return {
    title: String(items.title || items.name || items.server || `Server ${idx + 1}`),
    serverId,
    directUrl,
  };
}

function extractSlug(href: unknown): string {
  if (typeof href !== 'string' || !href) return '';
  const parts = href.split('?')[0].split('#')[0].replace(/\/+$/, '').split('/');
  return parts[parts.length - 1] || '';
}

/** Normalisasi berbagai bentuk respons server/quality menjadi StreamQuality[]. */
export function normalizeQualities(d: Record<string, any>): StreamQuality[] {
  // Format baru episode: data.details.server.qualityList.
  const rawQualities =
    d.server?.qualities ||
    d.server?.qualityList ||
    d.qualities ||
    d.qualityList ||
    d.mirror ||
    d.streaming ||
    d.servers ||
    [];

  if (Array.isArray(rawQualities)) {
    const isFlatServerList =
      rawQualities.length > 0 &&
      !Array.isArray(rawQualities[0]?.serverList) &&
      !Array.isArray(rawQualities[0]?.servers) &&
      (rawQualities[0]?.url || rawQualities[0]?.embedUrl || rawQualities[0]?.serverId);

    if (isFlatServerList) {
      const mapped = rawQualities
        .map((s: Record<string, any>, idx: number) => mapServerItem(s, idx))
        .filter((s: StreamServer) => Boolean(s.serverId));

      return mapped.length > 0 ? [{ title: 'Server Tersedia', serverList: mapped }] : [];
    }

    return rawQualities
      .map((q: Record<string, any>) => {
        const list = Array.isArray(q.serverList)
          ? q.serverList
          : Array.isArray(q.servers)
            ? q.servers
            : [];

        return {
          title: String(q.title || q.quality || 'Default'),
          serverList: list
            .map((s: Record<string, any>, idx: number) => mapServerItem(s, idx))
            .filter((s: StreamServer) => Boolean(s.serverId)),
        };
      })
      .filter((q: StreamQuality) => q.serverList.length > 0);
  }

  if (rawQualities && typeof rawQualities === 'object') {
    return Object.entries(rawQualities)
      .map(([qualityName, servers]) => ({
        title: qualityName,
        serverList: Array.isArray(servers)
          ? servers
              .map((s: Record<string, any>, idx: number) => mapServerItem(s, idx))
              .filter((s: StreamServer) => Boolean(s.serverId))
          : [],
      }))
      .filter((q) => q.serverList.length > 0);
  }

  return [];
}

/**
 * Urutan prioritas server berdasarkan judul + host URL langsung:
 * DesuStream (odcdn/odstream/moedesu), MP4Upload/DTube, lalu Mega dan mirror lain.
 * Dailymotion/Odysee/YouUpload diletakkan paling akhir karena sering gagal.
 */
export function rankStreamServers(qualities: StreamQuality[]): StreamServer[] {
  const serverWeight = (srv: StreamServer): number => {
    const title = srv.title || '';
    let titleWeight = 50;
    if (/odcdn|odstream|moedesu|desustream/i.test(title)) titleWeight = 100;
    else if (/mp4load|mp4upload|dtube|d\.tube/i.test(title)) titleWeight = 90;
    else if (/mega/i.test(title)) titleWeight = 20;
    else if (FRAGILE_TITLE_PATTERN.test(title)) titleWeight = 10;

    if (!srv.directUrl) return titleWeight;
    const hostScore = scoreStreamUrl(srv.directUrl);
    // URL langsung yang diketahui handal/fragile menimpa tebakan dari judul.
    if (hostScore >= 10) return Math.max(titleWeight, 95);
    if (hostScore > 0 && hostScore < 5) return Math.min(titleWeight, 10);
    return titleWeight;
  };
  const qualityWeight = (title: string): number => {
    if (/1080/i.test(title)) return 4;
    if (/720/i.test(title)) return 3;
    if (/480/i.test(title)) return 2;
    if (/360/i.test(title)) return 1;
    return 0;
  };

  return qualities
    .flatMap((q) => q.serverList.map((srv) => ({ srv, q: qualityWeight(q.title) })))
    .sort((a, b) => serverWeight(b.srv) - serverWeight(a.srv) || b.q - a.q)
    .map(({ srv }) => srv);
}
