import { expect, test } from '@playwright/test';
import { type MockState, mockApp } from './fixtures';

const state: MockState = { loggedIn: false, historyItems: [] };

test.beforeEach(async ({ page }) => {
  state.loggedIn = false;
  state.historyItems = [];
  await mockApp(page, state);
});

test.describe('AuthModal', () => {
  test('buka, focus trap, Escape, dan validasi form', async ({ page }) => {
    await page.goto('/anime');
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');

    // Fokus awal di input pertama.
    const email = dialog.getByPlaceholder('Alamat email');
    await expect(email).toBeFocused();

    // Focus trap: Tab berputar di dalam dialog.
    for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
    const insideDialog = await page.evaluate(() => {
      const dialogEl = document.querySelector('[role="dialog"]');
      return Boolean(dialogEl && dialogEl.contains(document.activeElement));
    });
    expect(insideDialog).toBe(true);

    // Validasi form kosong (constraint HTML5: tidak mengirim request).
    let loginRequests = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/login')) loginRequests++;
    });
    await dialog.getByRole('button', { name: 'Masuk', exact: true }).click();
    await page.waitForTimeout(300);
    expect(loginRequests).toBe(0);

    // Password salah -> pesan error dari API.
    await email.fill('demo@example.com');
    await dialog.getByPlaceholder('Password', { exact: true }).fill('salah');
    await dialog.getByRole('button', { name: 'Masuk', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Email atau password salah');

    // Escape menutup dialog.
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('login benar menampilkan state login, logout kembali ke tamu', async ({ page }) => {
    await page.goto('/anime');
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Alamat email').fill('demo@example.com');
    await dialog.getByPlaceholder('Password', { exact: true }).fill('rahasia123');
    await dialog.getByRole('button', { name: 'Masuk', exact: true }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('demo_otaku').first()).toBeVisible();
    // Tombol keluar sekarang ada di halaman profil.
    await page.locator('header').getByRole('link', { name: 'Profil' }).click();

    await page.getByRole('button', { name: 'Keluar' }).first().click();
    await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeVisible();
  });

  test('baris Lanjut Nonton muncul dari riwayat server saat login', async ({ page }) => {
    state.loggedIn = true;
    state.historyItems = [
      {
        id: 'h-1',
        anime_slug: 'solo-leveling',
        anime_title: 'Solo Leveling',
        poster_url: '',
        episode_slug: 'solo-leveling-episode-2',
        episode_number: '2',
        updated_at: 1_700_000_000_000,
      },
    ];
    // Poster kosong -> lanjut nonton butuh poster; proxy mock mengembalikan PNG.
    state.historyItems[0].poster_url = 'https://cdn.example.com/poster.jpg';

    await page.goto('/anime');
    await expect(page.getByText('Lanjut Nonton')).toBeVisible();
    await expect(page.getByText('Solo Leveling').first()).toBeVisible();
  });
});
