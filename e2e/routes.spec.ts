import { expect, test } from '@playwright/test';
import { type MockState, mockApp } from './fixtures';

const state: MockState = { loggedIn: false, historyItems: [] };

test.beforeEach(async ({ page }) => {
  state.loggedIn = false;
  state.historyItems = [];
  await mockApp(page, state);
});

test.describe('rute halaman', () => {
  const routes = [
    ['/', '/anime'],
    ['/anime', '/anime'],
    ['/donghua', '/donghua'],
    ['/anime/schedule', '/anime/schedule'],
    ['/donghua/schedule', '/donghua/schedule'],
    ['/anime/search', '/anime/search'],
    ['/donghua/search', '/donghua/search'],
    ['/anime/detail/solo-leveling', '/anime/detail/solo-leveling'],
    ['/donghua/detail/some-donghua', '/donghua/detail/some-donghua'],
    ['/anime/watch/solo-leveling-episode-1', '/anime/watch/solo-leveling-episode-1'],
    ['/wanime', '/wanime'],
    ['/watchlist', '/watchlist'],
    ['/leaderboard', '/leaderboard'],
    ['/profile', '/profile'],
    ['/privacy', '/privacy'],
    ['/terms', '/terms'],
    ['/halaman-ngawur', '/halaman-ngawur'],
  ] as const;

  for (const [path, expectedPath] of routes) {
    test(`${path} tidak redirect paksa dan render tanpa crash`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return;
        const text = msg.text();
        // Probe sesi tamu /api/auth/me memang 401; AuthProvider menanganinya
        // sebagai "belum login", dan Chromium mencatat status jaringan itu.
        if (text.includes('401 (Unauthorized)')) return;
        errors.push(text);
      });

      await page.goto(path);
      await expect(page.locator('#root')).toBeVisible();
      // Tunggu render selesai (spinner Suspense hilang).
      await expect(page.locator('.animate-spin')).toHaveCount(0, { timeout: 10_000 });

      expect(new URL(page.url()).pathname).toBe(expectedPath);

      if (path === '/halaman-ngawur') {
        await expect(page.getByText('404')).toBeVisible();
        await expect(page.getByText('Halaman tidak ditemukan')).toBeVisible();
      }

      expect(errors).toEqual([]);
    });
  }
});

test.describe('layout global', () => {
  test('tidak ada ikon </> atau link API di header; ada di footer', async ({ page }) => {
    await page.goto('/anime');
    const header = page.locator('header');
    await expect(header).toBeVisible();
    await expect(header.getByText('</>')).toHaveCount(0);
    await expect(header.locator('a[href*="api.adamsnyder.my.id"]')).toHaveCount(0);

    const footer = page.locator('footer');
    await expect(footer.locator('a[href="https://api.adamsnyder.my.id"]')).toHaveCount(1);
    await expect(footer.getByText('API Docs')).toBeVisible();
  });

  test('footer tidak tampil di halaman player', async ({ page }) => {
    await page.goto('/anime/watch/solo-leveling-episode-1');
    await expect(page.locator('footer')).toHaveCount(0);
  });
});

test.describe('tema', () => {
  test('toggle dark/light tersimpan setelah reload', async ({ page }) => {
    await page.goto('/anime');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: 'Aktifkan mode terang' }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => localStorage.getItem('snyder:theme'))).toBe('light');

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');

    await page.getByRole('button', { name: 'Aktifkan mode gelap' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('responsif', () => {
  const viewports = [320, 390, 768, 1280, 1440];
  const paths = ['/anime', '/anime/detail/solo-leveling', '/watchlist', '/leaderboard', '/privacy'];

  for (const width of viewports) {
    test(`tanpa overflow horizontal di ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of paths) {
        await page.goto(path);
        await expect(page.locator('#root')).toBeVisible();
        await expect(page.locator('.animate-spin')).toHaveCount(0, { timeout: 10_000 });
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `${path} @ ${width}px (scrollWidth ${overflow.scrollWidth} > ${overflow.innerWidth})`
        ).toBeLessThanOrEqual(overflow.innerWidth);
      }
    });
  }
});
