import { animeMetaCache } from './http';
import type { AnimeSummary, Pagination } from './types';

export function extractSlugFromHref(href: unknown): string {
  if (typeof href !== 'string' || !href) return '';
  const cleaned = href.split('?')[0].split('#')[0].replace(/\/+$/, '');
  const parts = cleaned.split('/');
  return parts[parts.length - 1] || '';
}

export function normalizeTitle(raw: unknown, fallback = 'Untitled'): string {
  const first = String(raw ?? '')
    .split('\t')[0]
    .replace(/\s+/g, ' ')
    .trim();
  return first || fallback;
}

/** Decode entitas HTML dasar yang kadang terbawa dari hasil scraping upstream. */
export function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&#0*38;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*34;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'");
}

/** Host yang sudah dipastikan menyajikan media lewat HTTPS. */
const HTTPS_SAFE_HOSTS = [
  /(^|\.)adamsnyder\.my\.id$/i,
  /otakudesu\./i,
  /donghive\./i,
  /blogspot\.com$/i,
  /odcloud\.net$/i,
  /desustream\./i,
  /filedon\.co$/i,
];

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

export function normalizeMediaUrl(raw: string): string {
  let url = decodeHtmlEntities(raw).trim();
  if (!url) return '';
  if (url.startsWith('//')) url = `https:${url}`;
  // Naikkan ke HTTPS hanya untuk host yang benar-benar mendukungnya,
  // supaya URL yang hanya tersedia lewat HTTP tidak rusak.
  if (/^http:\/\//i.test(url)) {
    const host = hostnameOf(url);
    if (host && HTTPS_SAFE_HOSTS.some((pattern) => pattern.test(host))) {
      url = url.replace(/^http:/i, 'https:');
    }
  }
  return url;
}

export function normalizePosterUrl(item: Record<string, any>): string {
  const candidates = [
    item.poster,
    item.thumb,
    item.thumbnail,
    item.image,
    item.img,
    item.cover,
    item.poster_url,
    item.image_url,
    item.thumbnail_url,
  ];

  for (const c of candidates) {
    let url = '';
    if (typeof c === 'string') url = c;
    else if (c && typeof c === 'object') {
      url = String(c.url || c.src || c.large || c.original || '');
    }
    url = url.trim();
    if (!url) continue;
    url = normalizeMediaUrl(url);
    return url;
  }
  return '';
}

export function pickSourceUrl(item: Record<string, any>): string | undefined {
  const candidates = [
    item.sourceUrl,
    item.otakudesuUrl,
    item.donghiveUrl,
    item.source_url,
    item.href,
  ];
  const found = candidates.find((value) => typeof value === 'string' && value.trim());
  return typeof found === 'string' ? found : undefined;
}

export function normalizeAnimeList(raw: unknown): AnimeSummary[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((rawItem: Record<string, unknown>) => {
      const item = rawItem || {};
      const sourceUrl = pickSourceUrl(item);
      const slug = String(
        item.animeId ||
          item.donghuaId ||
          item.slug ||
          item.id ||
          extractSlugFromHref(sourceUrl) ||
          ''
      );

      const epRaw = item.episodes || item.current_episode || item.episode || item.episode_count;

      const dateRaw =
        item.latestReleaseDate ||
        item.newest_release_date ||
        item.last_release_date ||
        item.lastReleaseDate ||
        item.releaseTime;

      const scoreRaw = item.score || item.rating;

      const summary: AnimeSummary = {
        title: normalizeTitle(item.title || item.name, 'Untitled'),
        poster: normalizePosterUrl(item),
        episodes: epRaw
          ? String(epRaw)
              .replace(/^\s*(episode|eps?)\.?\s*/i, '')
              .trim()
          : undefined,
        animeId: slug,
        latestReleaseDate: dateRaw ? String(dateRaw) : undefined,
        releaseDay:
          item.releaseDay || item.release_day
            ? String(item.releaseDay || item.release_day)
            : undefined,
        score: scoreRaw ? String(scoreRaw) : undefined,
        status: item.status ? String(item.status) : undefined,
        sourceUrl,
      };

      if (slug && summary.poster) animeMetaCache.set(slug, summary);
      return summary;
    })
    .filter((item) => Boolean(item.animeId));
}

export function extractSynopsisParagraphs(rawSynopsis: unknown): string[] {
  if (typeof rawSynopsis === 'string') {
    const trimmed = rawSynopsis.trim();
    if (!trimmed) return [];
    return trimmed
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }

  if (!rawSynopsis || typeof rawSynopsis !== 'object') return [];

  const record = rawSynopsis as Record<string, unknown>;
  // Format baru: synopsis.paragraphList.
  if (Array.isArray(record.paragraphList)) {
    return record.paragraphList
      .map((p) =>
        String(p ?? '')
          .replace(/\s+/g, ' ')
          .trim()
      )
      .filter(Boolean);
  }

  // Fallback format lama: synopsis.paragraphs / synopsis sebagai array.
  if (Array.isArray(record.paragraphs)) {
    return record.paragraphs
      .map((p) =>
        String(p ?? '')
          .replace(/\s+/g, ' ')
          .trim()
      )
      .filter(Boolean);
  }

  return [];
}

export function extractSynopsis(rawSynopsis: unknown): string {
  return extractSynopsisParagraphs(rawSynopsis).join('\n\n');
}

export function normalizePagination(raw: unknown): Pagination | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const toNullableNumber = (value: unknown): number | null => {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  };

  return {
    currentPage: toNullableNumber(p.currentPage),
    prevPage: toNullableNumber(p.prevPage),
    hasPrevPage: Boolean(p.hasPrevPage ?? p.prevPage),
    nextPage: toNullableNumber(p.nextPage),
    hasNextPage: Boolean(p.hasNextPage ?? p.nextPage),
    totalPages: toNullableNumber(p.totalPages),
  };
}

export function pickListRaw(data: any, keys: string[]): unknown[] {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  for (const key of keys) {
    if (Array.isArray(data[key])) return data[key];
  }
  return [];
}
