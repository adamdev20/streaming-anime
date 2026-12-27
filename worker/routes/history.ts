import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { historyUpsertSchema } from '../../shared/schemas';
import { createDb } from '../db/client';
import { watchHistory } from '../db/schema';
import { jsonError, readJson } from '../lib/http';
import { success } from '../lib/response';
import { requireAuth } from '../middleware/auth';
import type { AppEnv } from '../types';

export const historyRoutes = new Hono<AppEnv>();

// Auth hanya untuk rute yang terdaftar; path tak dikenal tetap JSON 404.
historyRoutes.use('/', requireAuth);
historyRoutes.use('/:animeSlug', requireAuth);

historyRoutes.get('/', async (c) => {
  const db = createDb(c.env.DB);
  const items = await db
    .select()
    .from(watchHistory)
    .where(eq(watchHistory.userId, c.get('auth').user.id))
    .orderBy(desc(watchHistory.updatedAt))
    .limit(100);
  return c.json(success({ items }));
});

historyRoutes.get('/:animeSlug', async (c) => {
  const db = createDb(c.env.DB);
  const [item] = await db
    .select()
    .from(watchHistory)
    .where(
      and(
        eq(watchHistory.userId, c.get('auth').user.id),
        eq(watchHistory.animeSlug, decodeURIComponent(c.req.param('animeSlug')))
      )
    )
    .limit(1);
  return c.json(success({ item: item ?? null }));
});

historyRoutes.put('/', async (c) => {
  const parsed = historyUpsertSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return jsonError(c, 'VALIDATION_ERROR', 'Data riwayat tidak valid', parsed.error.issues);
  }
  const db = createDb(c.env.DB);
  const userId = c.get('auth').user.id;
  const { anime_slug, anime_title, poster_url, episode_slug, episode_number, source } = parsed.data;
  const now = Date.now();

  await db
    .insert(watchHistory)
    .values({
      id: crypto.randomUUID(),
      userId,
      animeSlug: anime_slug,
      animeTitle: anime_title,
      posterUrl: poster_url ?? null,
      source,
      episodeSlug: episode_slug,
      episodeNumber: episode_number,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [watchHistory.userId, watchHistory.animeSlug],
      set: {
        animeTitle: anime_title,
        posterUrl: poster_url ?? null,
        source,
        episodeSlug: episode_slug,
        episodeNumber: episode_number,
        updatedAt: now,
      },
    });

  const [item] = await db
    .select()
    .from(watchHistory)
    .where(and(eq(watchHistory.userId, userId), eq(watchHistory.animeSlug, anime_slug)))
    .limit(1);
  return c.json(success({ item }));
});
