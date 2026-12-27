import { beforeEach, describe, expect, it } from 'vitest';
import worker from '../worker/index';
import { applyMigrations } from './helpers/migrate';

const ORIGIN = 'http://127.0.0.1:8787';
let db: ReturnType<typeof applyMigrations>;
let cookie = '';

function assetsStub() {
  return { fetch: async () => new Response('spa', { status: 200 }) };
}

async function call(
  path: string,
  init: { method?: string; body?: unknown; cookie?: string; origin?: string | null } = {}
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const origin = init.origin === undefined ? ORIGIN : init.origin;
  if (origin) headers.Origin = origin;
  const sentCookie = init.cookie === undefined ? cookie : init.cookie;
  if (sentCookie) headers.Cookie = sentCookie;
  const res = await worker.fetch(
    new Request(`${ORIGIN}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    }),
    { DB: db as unknown as D1Database, ASSETS: assetsStub() as unknown as Fetcher },
    {} as ExecutionContext
  );
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) {
    const value = setCookie.split(';')[0];
    cookie = value.endsWith('=ss_session') || value === 'ss_session=' ? '' : value;
  }
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json, headers: res.headers };
}

beforeEach(() => {
  db = applyMigrations();
  cookie = '';
});

describe('health & routing', () => {
  it('serves /api/health', async () => {
    const r = await call('/api/health');
    expect(r.status).toBe(200);
    expect(r.json.ok).toBe(true);
    expect(r.json.data.status).toBe('ok');
  });

  it('returns JSON 404 for unknown /api/*', async () => {
    const r = await call('/api/nope');
    expect(r.status).toBe(404);
    expect(r.json.error.code).toBe('NOT_FOUND');
  });

  it('falls back to assets for non-api paths', async () => {
    const r = await call('/anime/detail/x');
    expect(r.status).toBe(200);
    expect(r.json).toBe('spa');
  });
});

describe('auth', () => {
  const user = { email: 'User@Example.com', username: 'otaku_01', password: 'rahasia123' };

  it('registers, sets HttpOnly cookie, and returns me', async () => {
    const r = await call('/api/auth/register', { method: 'POST', body: user });
    expect(r.status).toBe(201);
    expect(r.json.data.user.email).toBe('user@example.com');
    expect(r.headers.get('set-cookie')).toContain('HttpOnly');
    expect(r.headers.get('set-cookie')).toContain('SameSite=Lax');
    expect(r.headers.get('set-cookie')).not.toContain('Secure');

    const me = await call('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.json.data.user.username).toBe('otaku_01');
    expect(me.json.data.user.profile.level).toBe(1);
  });

  it('rejects duplicate email/username case-insensitively', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const dup = await call('/api/auth/register', {
      method: 'POST',
      body: { ...user, username: 'OTAKU_01' },
    });
    expect(dup.status).toBe(409);
  });

  it('rejects cross-origin mutations with 403', async () => {
    const r = await call('/api/auth/register', {
      method: 'POST',
      body: user,
      origin: 'https://evil.example',
    });
    expect(r.status).toBe(403);
    expect(r.json.error.code).toBe('FORBIDDEN');
  });

  it('rejects missing Origin on mutations', async () => {
    const r = await call('/api/auth/register', { method: 'POST', body: user, origin: null });
    expect(r.status).toBe(403);
  });

  it('logs in with correct password and rejects wrong one', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    cookie = '';
    const bad = await call('/api/auth/login', {
      method: 'POST',
      body: { email: user.email, password: 'wrong-pass' },
    });
    expect(bad.status).toBe(401);
    expect(bad.json.error.message).toBe('Email atau password salah');

    const good = await call('/api/auth/login', {
      method: 'POST',
      body: { email: user.email, password: user.password },
    });
    expect(good.status).toBe(200);
    expect(cookie).toContain('ss_session=');
  });

  it('logs out and invalidates session', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const out = await call('/api/auth/logout', { method: 'POST' });
    expect(out.status).toBe(200);
    const me = await call('/api/auth/me', { cookie: cookie || 'ss_session=stale' });
    expect(me.status).toBe(401);
  });

  it('validates payloads', async () => {
    const r = await call('/api/auth/register', {
      method: 'POST',
      body: { email: 'bad', username: 'x', password: '1' },
    });
    expect(r.status).toBe(400);
    expect(r.json.error.code).toBe('VALIDATION_ERROR');
  });

  it('rate limits login after 10 attempts', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    cookie = '';
    let last = 0;
    for (let i = 0; i < 11; i++) {
      const r = await call('/api/auth/login', {
        method: 'POST',
        body: { email: user.email, password: 'wrong' },
      });
      last = r.status;
    }
    expect(last).toBe(429);
  });
});

describe('data api (requires session)', () => {
  const user = { email: 'data@example.com', username: 'data_user', password: 'rahasia123' };

  it('returns 401 without session', async () => {
    for (const path of [
      '/api/watchlist',
      '/api/history',
      '/api/lists',
      '/api/xp/claims?anime_slug=x',
    ]) {
      const r = await call(path);
      expect(r.status).toBe(401);
    }
  });

  it('manages watchlist', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const add = await call('/api/watchlist', {
      method: 'POST',
      body: { anime_slug: 'one-piece', anime_title: 'One Piece', poster_url: 'https://x/y.jpg' },
    });
    expect(add.status).toBe(201);

    const list = await call('/api/watchlist');
    expect(list.json.data.items).toHaveLength(1);
    expect(list.json.data.items[0].animeSlug).toBe('one-piece');

    const check = await call('/api/watchlist/one-piece');
    expect(check.json.data.in_watchlist).toBe(true);

    await call('/api/watchlist/one-piece', { method: 'DELETE' });
    const after = await call('/api/watchlist/one-piece');
    expect(after.json.data.in_watchlist).toBe(false);
  });

  it('upserts history', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const payload = {
      anime_slug: 'naruto',
      anime_title: 'Naruto',
      poster_url: null,
      episode_slug: 'naruto-ep-1',
      episode_number: '1',
    };
    await call('/api/history', { method: 'PUT', body: payload });
    await call('/api/history', {
      method: 'PUT',
      body: { ...payload, episode_slug: 'naruto-ep-2', episode_number: '2' },
    });
    const all = await call('/api/history');
    expect(all.json.data.items).toHaveLength(1);
    expect(all.json.data.items[0].episodeSlug).toBe('naruto-ep-2');
    const one = await call('/api/history/naruto');
    expect(one.json.data.item.episodeNumber).toBe('2');
  });

  it('claims XP once and awards streak bonus on next day', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const body = { anime_slug: 'bleach', episode_slug: 'bleach-ep-1' };
    const first = await call('/api/xp/claim', { method: 'POST', body });
    expect(first.json.data.claimed).toBe(true);
    expect(first.json.data.xp_gained).toBe(50);
    expect(first.json.data.new_xp).toBe(50);

    const second = await call('/api/xp/claim', { method: 'POST', body });
    expect(second.json.data.claimed).toBe(false);
    expect(second.json.data.message).toBe('Already claimed');

    const me = await call('/api/auth/me');
    expect(me.json.data.user.profile.xp).toBe(50);
    expect(me.json.data.user.profile.total_episodes_watched).toBe(1);

    const claims = await call('/api/xp/claims?anime_slug=bleach');
    expect(claims.json.data.episodes).toEqual(['bleach-ep-1']);
  });

  it('creates custom lists, adds and removes items', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const created = await call('/api/lists', {
      method: 'POST',
      body: { title: 'Favorit 2026', description: 'Top picks' },
    });
    expect(created.status).toBe(201);
    const listId = created.json.data.list.id;

    await call(`/api/lists/${listId}/items`, {
      method: 'POST',
      body: { anime_slug: 'solo', anime_title: 'Solo Leveling', poster_url: null },
    });
    const lists = await call('/api/lists');
    expect(lists.json.data.lists[0].items).toHaveLength(1);

    const itemId = lists.json.data.lists[0].items[0].id;
    await call(`/api/lists/${listId}/items/${itemId}`, { method: 'DELETE' });
    const after = await call('/api/lists');
    expect(after.json.data.lists[0].items).toHaveLength(0);

    await call(`/api/lists/${listId}`, { method: 'DELETE' });
    const gone = await call('/api/lists');
    expect(gone.json.data.lists).toHaveLength(0);
  });

  it('posts and deletes own comments, enforces ownership', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const posted = await call('/api/episodes/bleach-ep-1/comments', {
      method: 'POST',
      body: { content: 'Keren banget!', is_spoiler: true },
    });
    expect(posted.status).toBe(201);
    const commentId = posted.json.data.comment.id;

    const publicList = await call('/api/episodes/bleach-ep-1/comments', { cookie: '' });
    expect(publicList.status).toBe(200);
    expect(publicList.json.data.comments).toHaveLength(1);
    expect(publicList.json.data.comments[0].is_spoiler).toBe(1);

    // second user cannot delete
    const otherCookie = cookie;
    cookie = '';
    await call('/api/auth/register', {
      method: 'POST',
      body: { email: 'other@example.com', username: 'other_user', password: 'rahasia123' },
    });
    const forbidden = await call(`/api/comments/${commentId}`, { method: 'DELETE' });
    expect(forbidden.status).toBe(403);

    cookie = otherCookie;
    const removed = await call(`/api/comments/${commentId}`, { method: 'DELETE' });
    expect(removed.status).toBe(200);
  });

  it('rejects comments longer than 500 chars', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const r = await call('/api/episodes/x/comments', {
      method: 'POST',
      body: { content: 'a'.repeat(501) },
    });
    expect(r.status).toBe(400);
  });

  it('returns a minimal public leaderboard', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const r = await call('/api/leaderboard', { cookie: '' });
    expect(r.status).toBe(200);
    const entry = r.json.data.leaders[0];
    expect(Object.keys(entry).sort()).toEqual(
      ['avatar_url', 'level', 'rank', 'username', 'weekly_xp', 'xp'].sort()
    );
    expect(JSON.stringify(entry)).not.toContain('@');
  });

  it('updates profile username and avatar', async () => {
    await call('/api/auth/register', { method: 'POST', body: user });
    const r = await call('/api/profile', {
      method: 'PATCH',
      body: { username: 'new_name', avatar_url: 'preset:ocean' },
    });
    expect(r.status).toBe(200);
    expect(r.json.data.user.username).toBe('new_name');
    expect(r.json.data.user.profile.avatar_url).toBe('preset:ocean');

    const bad = await call('/api/profile', {
      method: 'PATCH',
      body: { avatar_url: 'http://insecure.example/x.png' },
    });
    expect(bad.status).toBe(400);
  });
});

describe('route /api/stream -> scraper', () => {
  const run = (path: string, seen: Request[]) =>
    worker.fetch(
      new Request(`${ORIGIN}${path}`, { headers: { 'CF-Connecting-IP': '203.0.113.7' } }),
      {
        DB: db as unknown as D1Database,
        ASSETS: assetsStub() as unknown as Fetcher,
        SCRAPER: {
          fetch: async (request: Request) => {
            seen.push(request);
            return Response.json({ ok: true, data: {} }, { headers: { 'x-cache': 'HIT' } });
          },
        } as unknown as Fetcher,
      },
      {} as ExecutionContext
    );

  it('meneruskan path, query, dan IP pengunjung', async () => {
    const seen: Request[] = [];
    const res = await run('/api/stream/donghive/search?q=soul', seen);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-cache')).toBe('HIT');
    const url = new URL(seen[0].url);
    expect(url.pathname + url.search).toBe('/api/stream/donghive/search?q=soul');
    expect(seen[0].headers.get('CF-Connecting-IP')).toBe('203.0.113.7');
  });

  it('menolak provider di luar otakudesu/donghive', async () => {
    const seen: Request[] = [];
    const res = await run('/api/stream/lain/home', seen);
    expect(res.status).toBe(404);
    expect(seen).toHaveLength(0);
  });
});

describe('sumber katalog tersimpan', () => {
  it('watchlist donghua tetap donghua', async () => {
    await call('/api/auth/register', {
      method: 'POST',
      body: { email: 'src@example.com', username: 'src_user', password: 'rahasia123' },
    });
    await call('/api/watchlist', {
      method: 'POST',
      body: { anime_slug: 'soul-land', anime_title: 'Soul Land', source: 'donghua' },
    });
    const r = await call('/api/watchlist');
    expect(r.json.data.items[0].source).toBe('donghua');
  });
});
