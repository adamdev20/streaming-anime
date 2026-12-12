/**
 * Mencari poster lewat judul di AniList (GraphQL publik, CORS terbuka, tanpa key).
 * Dipakai sebagai cadangan ketika gambar dari sumber (mis. anichin) tidak bisa dimuat.
 * Hasil di-cache di localStorage supaya tidak mengulang request.
 */
const ENDPOINT = 'https://graphql.anilist.co';
const CACHE_KEY = 'snyder:poster-cache:v1';
const POSITIVE_TTL = 30 * 24 * 3600 * 1000;
const NEGATIVE_TTL = 24 * 3600 * 1000;
const MAX_ENTRIES = 600;

type CacheEntry = { u: string; t: number };
let cache: Record<string, CacheEntry> | null = null;
const inflight = new Map<string, Promise<string | null>>();

function loadCache(): Record<string, CacheEntry> {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
  } catch {
    cache = {};
  }
  return cache!;
}

function saveCache() {
  try {
    const c = loadCache();
    const keys = Object.keys(c);
    if (keys.length > MAX_ENTRIES) {
      keys
        .sort((a, b) => c[a].t - c[b].t)
        .slice(0, keys.length - MAX_ENTRIES)
        .forEach((k) => delete c[k]);
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* storage penuh / diblokir */
  }
}

export function cleanTitle(raw: string): string {
  return raw
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/\bsub(title)?\.?\s*(indonesia|indo)\b/gi, ' ')
    .replace(/\b(episode|eps?)\.?\s*\d+(\s*[-–]\s*\d+)?\b/gi, ' ')
    .replace(/\b(season|musim)\s*\d+\b/gi, ' ')
    .replace(/\bS\d{1,2}\b/g, ' ')
    .replace(/\b(end|tamat|batch|final)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Antrian sederhana agar tidak menembak AniList terlalu cepat (limit rate).
let active = 0;
const waiting: Array<() => void> = [];
function acquire(): Promise<void> {
  if (active < 2) {
    active++;
    return Promise.resolve();
  }
  return new Promise((res) => waiting.push(() => { active++; res(); }));
}
function release() {
  active--;
  waiting.shift()?.();
}

async function queryAniList(search: string, cn: boolean): Promise<string | null | undefined> {
  await acquire();
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query: `query($q:String,$cn:CountryCode){
          Media(search:$q,type:ANIME,countryOfOrigin:$cn,sort:SEARCH_MATCH){
            coverImage{extraLarge large}
          }
        }`,
        variables: { q: search, cn: cn ? 'CN' : null },
      }),
    });
    if (res.status === 429) return undefined; // jangan di-cache, coba lagi nanti
    if (!res.ok) return null;
    const json = await res.json();
    const cover = json?.data?.Media?.coverImage;
    return cover?.extraLarge || cover?.large || null;
  } catch {
    return undefined;
  } finally {
    // jeda kecil antar request
    setTimeout(release, 350);
  }
}

export function lookupPoster(
  title: string,
  opts: { cn?: boolean } = {}
): Promise<string | null> {
  const search = cleanTitle(title);
  if (search.length < 2) return Promise.resolve(null);

  const key = `${opts.cn ? 'cn:' : ''}${search.toLowerCase()}`;
  const c = loadCache();
  const hit = c[key];
  if (hit) {
    const ttl = hit.u ? POSITIVE_TTL : NEGATIVE_TTL;
    if (Date.now() - hit.t < ttl) return Promise.resolve(hit.u || null);
  }

  const pending = inflight.get(key);
  if (pending) return pending;

  const p = (async () => {
    let result = await queryAniList(search, Boolean(opts.cn));
    // Filter negara terlalu ketat? coba sekali tanpa filter.
    if (result === null && opts.cn) result = await queryAniList(search, false);
    if (result === undefined) return null;
    c[key] = { u: result || '', t: Date.now() };
    saveCache();
    return result || null;
  })().finally(() => inflight.delete(key));

  inflight.set(key, p);
  return p;
}
