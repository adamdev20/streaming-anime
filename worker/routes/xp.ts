import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { xpClaimSchema } from '../../shared/schemas';
import { createDb } from '../db/client';
import { episodeXpClaims, profiles } from '../db/schema';
import { jsonError, readJson } from '../lib/http';
import { success } from '../lib/response';
import { computeClaim } from '../lib/xp';
import { requireAuth } from '../middleware/auth';
import type { AppEnv } from '../types';

export const xpRoutes = new Hono<AppEnv>();

// Auth hanya untuk rute yang terdaftar; path tak dikenal tetap JSON 404.
xpRoutes.use('/claim', requireAuth);
xpRoutes.use('/claims', requireAuth);

xpRoutes.post('/claim', async (c) => {
  const parsed = xpClaimSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return jsonError(c, 'VALIDATION_ERROR', 'Data klaim tidak valid', parsed.error.issues);
  }
  const { anime_slug, episode_slug } = parsed.data;
  const db = createDb(c.env.DB);
  const userId = c.get('auth').user.id;
  const now = Date.now();

  const [inserted] = await db
    .insert(episodeXpClaims)
    .values({
      id: crypto.randomUUID(),
      userId,
      animeSlug: anime_slug,
      episodeSlug: episode_slug,
      xpEarned: 0,
      claimedAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: episodeXpClaims.id });

  if (!inserted) {
    return c.json(success({ claimed: false, message: 'Already claimed' }));
  }

  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  const result = computeClaim({
    xp: profile.xp,
    level: profile.level,
    weeklyXp: profile.weeklyXp,
    weeklyXpWeek: profile.weeklyXpWeek,
    streakDays: profile.streakDays,
    lastWatchedDate: profile.lastWatchedDate,
    totalEpisodesWatched: profile.totalEpisodesWatched,
    now,
  });

  await db.batch([
    db
      .update(profiles)
      .set({
        xp: result.newXp,
        level: result.newLevel,
        weeklyXp: result.weeklyXp,
        weeklyXpWeek: result.weeklyXpWeek,
        streakDays: result.streakDays,
        lastWatchedDate: result.lastWatchedDate,
        totalEpisodesWatched: result.totalEpisodesWatched,
        updatedAt: now,
      })
      .where(eq(profiles.userId, userId)),
    db
      .update(episodeXpClaims)
      .set({ xpEarned: result.xpGained })
      .where(eq(episodeXpClaims.id, inserted.id)),
  ]);

  return c.json(
    success({
      claimed: true,
      xp_gained: result.xpGained,
      new_xp: result.newXp,
      new_level: result.newLevel,
      leveled_up: result.leveledUp,
      streak_days: result.streakDays,
    })
  );
});

xpRoutes.get('/claims', async (c) => {
  const animeSlug = c.req.query('anime_slug');
  if (!animeSlug) return jsonError(c, 'VALIDATION_ERROR', 'anime_slug wajib diisi');
  const db = createDb(c.env.DB);
  const rows = await db
    .select({ episodeSlug: episodeXpClaims.episodeSlug })
    .from(episodeXpClaims)
    .where(
      and(
        eq(episodeXpClaims.userId, c.get('auth').user.id),
        eq(episodeXpClaims.animeSlug, animeSlug)
      )
    );
  return c.json(success({ episodes: rows.map((r) => r.episodeSlug) }));
});
