/**
 * Fase 7: kontrak routing Worker + static assets.
 *
 * - Semua /api/* yang tidak terdaftar -> JSON 404 (bukan HTML SPA).
 * - Path halaman SPA (termasuk rute bersarang & tak dikenal) -> ASSETS, tidak
 *   pernah tertelan handler /api/*.
 * - Binding DB wajib ada; binding opsional (ENVIRONMENT) aman bila kosong.
 */
import { describe, expect, it } from 'vitest';
import worker from '../worker/index';
import { applyMigrations } from './helpers/migrate';

const ORIGIN = 'http://127.0.0.1:8787';

function assetsStub(seen: string[]) {
  return {
    fetch: async (request: Request) => {
      seen.push(new URL(request.url).pathname);
      return new Response('<!doctype html><div id="root"></div>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    },
  };
}

async function call(
  path: string,
  init: { method?: string; db?: boolean; env?: Record<string, unknown> } = {}
) {
  const seen: string[] = [];
  const bindings: Record<string, unknown> = {
    ASSETS: assetsStub(seen),
    ...(init.db === false ? {} : { DB: applyMigrations() as unknown as D1Database }),
    ...(init.env ?? {}),
  } as Record<string, unknown>;
  const res = await worker.fetch(
    new Request(`${ORIGIN}${path}`, {
      method: init.method ?? 'GET',
      headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    }),
    bindings as never,
    {} as ExecutionContext
  );
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, text, json, contentType: res.headers.get('content-type'), seen };
}

describe('/api/* routing', () => {
  const unknownApiPaths = [
    '/api',
    '/api/',
    '/api/unknown',
    '/api/unknown/nested/deep',
    '/api/auth/nope',
    '/api/watchlist/extra/segments/here',
    '/api/episodes/',
  ];

  for (const path of unknownApiPaths) {
    it(`returns JSON 404 for ${path}`, async () => {
      const r = await call(path);
      expect(r.status).toBe(404);
      expect(r.contentType).toContain('application/json');
      expect(r.json).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
      // Tidak pernah jatuh ke ASSETS / HTML SPA.
      expect(r.seen).toEqual([]);
      expect(r.text).not.toContain('<!doctype html');
    });
  }

  it('returns JSON 404 for unknown /api/* on non-GET methods too', async () => {
    const r = await call('/api/ghost', { method: 'DELETE' });
    expect(r.status).toBe(404);
    expect(r.json.error.code).toBe('NOT_FOUND');
    expect(r.seen).toEqual([]);
  });

  it('keeps /api/health working', async () => {
    const r = await call('/api/health');
    expect(r.status).toBe(200);
    expect(r.json.data.status).toBe('ok');
    expect(r.seen).toEqual([]);
  });

  it('serves protected /api routes from the Worker (401 JSON, not SPA)', async () => {
    const r = await call('/api/watchlist');
    expect(r.status).toBe(401);
    expect(r.json.error.code).toBe('UNAUTHORIZED');
    expect(r.seen).toEqual([]);
  });
});

describe('SPA page routing', () => {
  const spaPaths = [
    '/',
    '/anime',
    '/donghua',
    '/anime/schedule',
    '/donghua/schedule',
    '/anime/search',
    '/donghua/search',
    '/anime/detail/x',
    '/anime/detail/some-anime-slug',
    '/donghua/detail/some-donghua-slug',
    '/anime/watch/some-episode',
    '/wanime', // rute lama salah ketik -> SPA (NotFound di klien)
    '/watchlist',
    '/leaderboard',
    '/profile',
    '/privacy',
    '/terms',
    '/halaman-ngawur',
    '/assets/index-abc123.js',
    '/favicon.svg',
  ];

  for (const path of spaPaths) {
    it(`delegates ${path} to ASSETS`, async () => {
      const r = await call(path);
      expect(r.seen).toEqual([path]);
      expect(r.status).toBe(200);
      expect(r.text).toContain('id="root"');
    });
  }

  it('never routes a page path into the API handler', async () => {
    const r = await call('/apiary');
    expect(r.seen).toEqual(['/apiary']);
    expect(r.json).toBeNull();
  });
});

describe('bindings', () => {
  it('works with only required bindings (optional env absent)', async () => {
    const r = await call('/api/health', { env: undefined });
    expect(r.status).toBe(200);
  });

  it('accepts an explicit ENVIRONMENT value', async () => {
    const r = await call('/api/health', { env: { ENVIRONMENT: 'production' } });
    expect(r.status).toBe(200);
  });

  it('returns JSON 500 (not HTML) when DB is missing on a DB-backed route', async () => {
    const r = await call('/api/leaderboard', { db: false });
    expect(r.status).toBe(500);
    expect(r.contentType).toContain('application/json');
    expect(r.json.error.code).toBe('INTERNAL_ERROR');
  });
});
