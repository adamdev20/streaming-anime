import { expect, test } from '@playwright/test';
import { type MockState, mockApp, XSS_COMMENT } from './fixtures';

const state: MockState = { loggedIn: true, historyItems: [] };

test.beforeEach(async ({ page }) => {
  state.loggedIn = true;
  await mockApp(page, state);
});

test.describe('halaman player', () => {
  test('mode teater, drawer episode, dan komentar anti-XSS', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/anime/watch/solo-leveling-episode-1');
    await expect(page.locator('iframe').first()).toBeVisible();

    // Mode teater (bioskop).
    await page.getByRole('button', { name: /Mode bioskop/ }).click();
    await expect(page.getByRole('button', { name: /Nyalakan lampu/ })).toBeVisible();
    await page.getByRole('button', { name: 'Keluar dari mode bioskop' }).click({ position: { x: 5, y: 5 } });
    await expect(page.getByRole('button', { name: /Mode bioskop/ })).toBeVisible();

    // Drawer / daftar episode.
    await page.getByRole('button', { name: 'Episode', exact: true }).click();
    const drawer = page.getByText('Pilih Episode');
    await expect(drawer).toBeVisible();
    await expect(page.getByRole('button', { name: 'Episode 2' })).toBeVisible();
    await page.getByPlaceholder('Cari episode...').fill('2');
    await expect(page.getByRole('button', { name: 'Episode 1' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Tutup daftar episode' }).click();
    await expect(drawer).toHaveCount(0);

    // Komentar berisi payload XSS dirender sebagai teks biasa.
    const xssNode = page.getByText(XSS_COMMENT, { exact: true });
    await expect(xssNode).toBeVisible();
    expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
    await expect(page.locator('script', { hasText: '__xss' })).toHaveCount(0);

    // Spoiler tersembunyi (blur + overlay) sampai diklik.
    const spoilerText = page.getByText('Spoiler besar di episode ini');
    await expect(spoilerText).toHaveClass(/blur-md/);
    await page.getByRole('button', { name: /Spoiler, klik untuk lihat/ }).click();
    await expect(spoilerText).not.toHaveClass(/blur-md/);
    await expect(page.getByRole('button', { name: /Spoiler, klik untuk lihat/ })).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
