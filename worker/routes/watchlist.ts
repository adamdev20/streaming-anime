import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { watchlistItemSchema } from '../../shared/schemas';
import { createDb } from '../db/client';
import { watchlist } from '../db/schema';
import { jsonError, readJson } from '../lib/http';
import { success } from '../lib/response';
import { requireAuth } from '../middleware/auth';
import type { AppEnv } from '../types';

export const watchlistRoutes = new Hono<AppEnv>();

// Auth hanya untuk rute yang benar-benar ada: path tak dikenal di bawah
// /api/watchlist/* harus tetap jatuh ke JSON 404 (bukan 401 karena middleware).
watchlistRoutes.use('/', requireAuth);
watchlistRoutes.use('/:slug', requireAuth);

watchlistRoutes.get('/', async (c) => {
  const db = createDb(c.env.DB);
  const items = await db
    .select()
    .from(watchlist)
    .where(eq(watchlist.userId, c.get('auth').user.id))
    .orderBy(desc(watchlist.createdAt));
  return c.json(success({ items }));
});

watchlistRoutes.post('/', async (c) => {
  const parsed = watchlistItemSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return jsonError(c, 'VALIDATION_ERROR', 'Data watchlist tidak valid', parsed.error.issues);
  }
  const db = createDb(c.env.DB);
  const userId = c.get('auth').user.id;
  const { anime_slug, anime_title, poster_url, source } = parsed.data;

  await db
    .insert(watchlist)
    .values({
      id: crypto.randomUUID(),
      userId,
      animeSlug: anime_slug,
      animeTitle: anime_title,
      posterUrl: poster_url ?? null,
      source,
      createdAt: Date.now(),
    })
    .onConflictDoNothing();

  return c.json(success({ in_watchlist: true }), 201);
});

watchlistRoutes.get('/:slug', async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db
    .select({ id: watchlist.id })
    .from(watchlist)
    .where(
      and(
        eq(watchlist.userId, c.get('auth').user.id),
        eq(watchlist.animeSlug, decodeURIComponent(c.req.param('slug')))
      )
    )
    .limit(1);
  return c.json(success({ in_watchlist: rows.length > 0 }));
});

watchlistRoutes.delete('/:slug', async (c) => {
  const db = createDb(c.env.DB);
  await db
    .delete(watchlist)
    .where(
      and(
        eq(watchlist.userId, c.get('auth').user.id),
        eq(watchlist.animeSlug, decodeURIComponent(c.req.param('slug')))
      )
    );
  return c.json(success({ in_watchlist: false }));
});
