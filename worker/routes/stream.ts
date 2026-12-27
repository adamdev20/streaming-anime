import { type Context, Hono } from 'hono';
import { jsonError } from '../lib/http';
import type { AppEnv } from '../types';

/**
 * Gerbang satu origin ke stream-scraper-api: /api/stream/* diteruskan apa adanya.
 * Urutan target: SCRAPER_URL (dev/override) -> service binding SCRAPER -> domain publik.
 *
 * Hanya JSON katalog yang lewat sini. /proxy (HTML player pihak ketiga) sengaja
 * tetap di domain API supaya skripnya tidak pernah jalan di origin yang memegang sesi.
 */
const DEFAULT_SCRAPER_URL = 'https://api.adamsnyder.my.id';
const PROVIDERS = new Set(['otakudesu', 'donghive']);
const TIMEOUT_MS = 30_000;
const PASS_HEADERS = [
  'content-type',
  'cache-control',
  'x-cache',
  'retry-after',
  'x-ratelimit-limit',
  'x-ratelimit-remaining',
  'x-ratelimit-reset',
];

export const streamRoutes = new Hono<AppEnv>();

async function forward(c: Context<AppEnv>): Promise<Response> {
  const incoming = new URL(c.req.url);
  const override = c.env.SCRAPER_URL?.trim().replace(/\/+$/, '');
  const base = override || DEFAULT_SCRAPER_URL;
  const target = `${base}${incoming.pathname}${incoming.search}`;

  const headers = new Headers({ Accept: 'application/json' });
  // Rate limit scraper dihitung per pengunjung, bukan per Worker.
  const ip = c.req.header('CF-Connecting-IP');
  if (ip) headers.set('CF-Connecting-IP', ip);

  const request = new Request(target, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });

  try {
    const upstream =
      !override && c.env.SCRAPER ? await c.env.SCRAPER.fetch(request) : await fetch(request);
    const out = new Headers();
    for (const name of PASS_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) out.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers: out });
  } catch (error) {
    console.error('[stream] scraper tidak terjangkau', error);
    return c.json(
      { ok: false, error: { code: 'UPSTREAM_ERROR', message: 'Scraper tidak dapat dihubungi' } },
      502
    );
  }
}

streamRoutes.get('/providers', forward);
streamRoutes.get('/:provider/:action', (c) => {
  if (!PROVIDERS.has(c.req.param('provider'))) {
    return jsonError(c, 'NOT_FOUND', 'Provider tidak ditemukan');
  }
  return forward(c);
});
