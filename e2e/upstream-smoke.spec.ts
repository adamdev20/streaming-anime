import { expect, test } from '@playwright/test';

/**
 * Smoke check read-only ke SnyderAPI asli (bukan mock), memverifikasi CORS
 * dan struktur envelope. Tidak memutasi data apa pun.
 */
const API = 'https://api.adamsnyder.my.id';

test.describe('SnyderAPI live smoke (read-only)', () => {
  test('GET /api/stream/providers: 200, CORS *, envelope valid', async ({ request }) => {
    const res = await request.get(`${API}/api/stream/providers`, {
      headers: { Accept: 'application/json' },
      timeout: 30_000,
    });
    expect(res.status()).toBe(200);
    expect(res.headers()['access-control-allow-origin']).toBe('*');
    expect(res.headers()['content-type']).toContain('application/json');

    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(Array.isArray(body.data.providers)).toBe(true);
    expect(body.data.providers.length).toBeGreaterThan(0);
    for (const provider of body.data.providers) {
      expect(typeof provider.id).toBe('string');
      expect(Array.isArray(provider.actions)).toBe(true);
    }
  });

  test('CORS benar-benar mengizinkan fetch dari origin browser SPA', async ({ page }) => {
    // Spec ini fokus ke SnyderAPI asli; endpoint user di origin preview di-mock
    // agar tidak menembak Worker lokal yang memang tidak berjalan di mesin ini.
    await page.route('http://127.0.0.1:4173/api/**', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Belum login' } }),
      })
    );
    await page.goto('/privacy');
    const result = await page.evaluate(async (api) => {
      try {
        const res = await fetch(`${api}/api/stream/providers`, {
          headers: { Accept: 'application/json' },
        });
        const body = await res.json();
        return { status: res.status, ok: body.ok, count: body?.data?.providers?.length ?? 0 };
      } catch (error) {
        return { error: String(error) };
      }
    }, API);
    expect(result).toEqual({ status: 200, ok: true, count: expect.any(Number) });
  });
});
