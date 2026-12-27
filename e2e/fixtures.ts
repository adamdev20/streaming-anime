import type { Page } from '@playwright/test';

/**
 * Mock ringan untuk E2E: katalog SnyderAPI dan API user Worker sendiri
 * dijawab di dalam browser supaya tes deterministik tanpa jaringan asli.
 */

export const DEMO_USER = {
  id: 'user-1',
  email: 'demo@example.com',
  username: 'demo_otaku',
  created_at: 1_700_000_000_000,
  profile: {
    avatar_url: 'preset:cherry',
    xp: 120,
    weekly_xp: 70,
    level: 2,
    total_episodes_watched: 3,
    streak_days: 2,
    last_watched_date: '2026-12-20',
  },
};

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

const CATALOG = [
  { animeId: 'solo-leveling', title: 'Solo Leveling', poster: '', episodes: '12' },
  { animeId: 'one-piece', title: 'One Piece', poster: '', episodes: '1100' },
  { animeId: 'bleach', title: 'Bleach', poster: '', episodes: '366' },
];

const DETAIL = {
  title: 'Solo Leveling',
  synopsis: 'Sung Jinwoo, hunter terlemah, naik level setelah sistem misterius muncul.',
  poster: '',
  score: '8.7',
  status: 'Ongoing',
  episodeList: [
    { title: 'Episode 1', episodeId: 'solo-leveling-episode-1' },
    { title: 'Episode 2', episodeId: 'solo-leveling-episode-2' },
  ],
  genreList: [{ title: 'Action', genreId: 'action' }],
};

const EPISODE = {
  title: 'Episode 1',
  animeId: 'solo-leveling',
  server: {
    qualityList: [
      {
        title: '720p',
        serverList: [
          { title: 'DesuStream', serverId: 'srv-1', url: 'https://desustream.net/embed/abc' },
        ],
      },
    ],
  },
};

/** Payload komentar jahat: harus tampil sebagai teks biasa (anti-XSS). */
export const XSS_COMMENT = '<script>window.__xss = 1</script><img src=x onerror="window.__xss = 2">';

const COMMENTS = [
  {
    id: 'c-1',
    content: XSS_COMMENT,
    is_spoiler: 0,
    created_at: 1_700_000_000_000,
    username: 'demo_otaku',
    avatar_url: 'preset:cherry',
    level: 2,
  },
  {
    id: 'c-2',
    content: 'Spoiler besar di episode ini',
    is_spoiler: 1,
    created_at: 1_699_000_000_000,
    username: 'other_user',
    avatar_url: 'preset:ocean',
    level: 6,
  },
];

function json(body: unknown, status = 200) {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  };
}

const ok = (data: unknown, status = 200) => json({ ok: true, data }, status);
const fail = (code: string, message: string, status: number) =>
  json({ ok: false, error: { code, message } }, status);

export interface MockState {
  loggedIn: boolean;
  historyItems: Array<Record<string, unknown>>;
}

export async function mockApp(page: Page, state: MockState): Promise<void> {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const host = url.hostname;
    const path = url.pathname;
    const method = route.request().method();

    // --- Aset eksternal: dijawab kosong supaya tidak ada console error. ---
    if (host === 'fonts.googleapis.com') {
      return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    }
    if (host === 'desustream.net') {
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><html><body><p>player mock</p></body></html>',
      });
    }

    // --- Katalog & media dari SnyderAPI (mock ringan). ---
    if (host === 'api.adamsnyder.my.id' || path.startsWith('/api/stream/')) {
      if (path === '/proxy') {
        return route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1PX });
      }
      const action = path.split('/').pop() ?? '';
      if (action === 'home') {
        return route.fulfill(ok({ ongoing: CATALOG, completed: CATALOG.slice(0, 2) }));
      }
      if (action === 'detail') {
        return route.fulfill(ok({ details: DETAIL }));
      }
      if (action === 'episode') {
        return route.fulfill(ok({ details: EPISODE }));
      }
      if (action === 'schedule') {
        return route.fulfill(
          ok({ scheduleList: [{ day: 'Senin', animeList: CATALOG.slice(0, 2) }] })
        );
      }
      if (action === 'search') {
        return route.fulfill(ok({ animeList: CATALOG.slice(0, 1) }));
      }
      if (action === 'server') {
        return route.fulfill(ok({ url: 'https://desustream.net/embed/abc' }));
      }
      return route.fulfill(ok({}));
    }

    // --- API milik Worker (di-mock per endpoint). ---
    if (path.startsWith('/api/')) {
      if (path === '/api/auth/me') {
        return state.loggedIn
          ? route.fulfill(ok({ user: DEMO_USER }))
          : route.fulfill(fail('UNAUTHORIZED', 'Belum login', 401));
      }
      if (path === '/api/auth/login' && method === 'POST') {
        const body = route.request().postDataJSON() as { email?: string; password?: string };
        if (body.email === 'demo@example.com' && body.password === 'rahasia123') {
          state.loggedIn = true;
          return route.fulfill(ok({ user: DEMO_USER }));
        }
        return route.fulfill(fail('UNAUTHORIZED', 'Email atau password salah', 401));
      }
      if (path === '/api/auth/register' && method === 'POST') {
        state.loggedIn = true;
        return route.fulfill(ok({ user: DEMO_USER }, 201));
      }
      if (path === '/api/auth/logout' && method === 'POST') {
        state.loggedIn = false;
        return route.fulfill(ok({ logged_out: true }));
      }
      if (path === '/api/leaderboard') {
        return route.fulfill(
          ok({
            mode: 'all',
            leaders: [
              {
                rank: 1,
                username: 'demo_otaku',
                avatar_url: 'preset:cherry',
                xp: 120,
                weekly_xp: 70,
                level: 2,
              },
            ],
          })
        );
      }
      if (path === '/api/watchlist') {
        return route.fulfill(ok({ items: [] }));
      }
      if (path.startsWith('/api/watchlist/')) {
        return route.fulfill(ok({ in_watchlist: false }));
      }
      if (path === '/api/history' && method === 'GET') {
        return route.fulfill(ok({ items: state.historyItems }));
      }
      if (path === '/api/history' && method === 'PUT') {
        return route.fulfill(ok({ item: null }));
      }
      if (path.startsWith('/api/history/')) {
        return route.fulfill(ok({ item: null }));
      }
      if (path.startsWith('/api/xp/claims')) {
        return route.fulfill(ok({ episodes: [] }));
      }
      if (path === '/api/xp/claim') {
        return route.fulfill(
          ok({
            claimed: true,
            xp_gained: 50,
            new_xp: 170,
            new_level: 2,
            leveled_up: false,
            streak_days: 3,
          })
        );
      }
      if (path === '/api/lists') {
        return route.fulfill(ok({ lists: [] }));
      }
      if (path.includes('/comments') && method === 'GET') {
        return route.fulfill(ok({ comments: COMMENTS }));
      }
      if (path.includes('/comments') && method === 'POST') {
        return route.fulfill(ok({ comment: COMMENTS[0] }, 201));
      }
      if (path.startsWith('/api/comments/') && method === 'DELETE') {
        return route.fulfill(ok({ deleted: true }));
      }
      return route.fulfill(fail('NOT_FOUND', 'Endpoint tidak ditemukan', 404));
    }

    // Dokumen HTML, JS, CSS, dan favicon dilayani server preview sungguhan.
    return route.continue();
  });
}
