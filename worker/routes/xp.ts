import { and, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { xpClaimSchema } from '../../shared/schemas';
import { createDb } from '../db/client';
import { episodeXpClaims, profiles } from '../db/schema';
import { jsonError, readJson } from '../lib/http';
import { consumeRateLimit } from '../lib/rateLimit';
import { success } from '../lib/response';
import {
  addDays,
  isoWeekKey,
  levelForXp,
  STREAK_BONUS_XP,
  wibDate,
  XP_PER_EPISODE,
} from '../lib/xp';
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

  const [done] = await db
    .select({ id: episodeXpClaims.id })
    .from(episodeXpClaims)
    .where(and(eq(episodeXpClaims.userId, userId), eq(episodeXpClaims.episodeSlug, episode_slug)))
    .limit(1);
  const already = () => c.json(success({ claimed: false, message: 'Already claimed' }));
  if (done) return already();

  // Anti-farming: jeda antar klaim dan batas harian.
  for (const scope of ['claim', 'claimDay'] as const) {
    if (!(await consumeRateLimit(db, scope, userId, now)).allowed) {
      return jsonError(c, 'RATE_LIMITED', 'Klaim XP terlalu cepat. Coba lagi nanti.');
    }
  }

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
  if (!inserted) return already();

  // Semua dihitung di SQL dalam satu batch supaya klaim bersamaan tidak saling menimpa.
  const today = wibDate(now);
  const week = isoWeekKey(today);
  const yesterday = addDays(today, -1);
  const gain = sql<number>`(${XP_PER_EPISODE} + CASE WHEN ${profiles.lastWatchedDate} = ${yesterday} THEN ${STREAK_BONUS_XP} ELSE 0 END)`;
  const [claimRows, profileRows] = await db.batch([
    db
      .update(episodeXpClaims)
      .set({
        xpEarned: sql`(SELECT ${XP_PER_EPISODE} + CASE WHEN last_watched_date = ${yesterday} THEN ${STREAK_BONUS_XP} ELSE 0 END FROM profiles WHERE user_id = ${userId})`,
      })
      .where(eq(episodeXpClaims.id, inserted.id))
      .returning({ gained: episodeXpClaims.xpEarned }),
    db
      .update(profiles)
      .set({
        xp: sql`${profiles.xp} + ${gain}`,
        weeklyXp: sql`CASE WHEN ${profiles.weeklyXpWeek} = ${week} THEN ${profiles.weeklyXp} ELSE 0 END + ${gain}`,
        weeklyXpWeek: week,
        streakDays: sql`CASE WHEN ${profiles.lastWatchedDate} = ${today} THEN MAX(1, ${profiles.streakDays}) WHEN ${profiles.lastWatchedDate} = ${yesterday} THEN ${profiles.streakDays} + 1 ELSE 1 END`,
        lastWatchedDate: today,
        totalEpisodesWatched: sql`${profiles.totalEpisodesWatched} + 1`,
        updatedAt: now,
      })
      .where(eq(profiles.userId, userId))
      .returning({ xp: profiles.xp, level: profiles.level, streakDays: profiles.streakDays }),
  ]);
  const xpGained = claimRows[0].gained;
  const updated = profileRows[0];
  const level = levelForXp(updated.xp);
  if (level > updated.level) {
    await db.update(profiles).set({ level }).where(eq(profiles.userId, userId));
  }

  return c.json(
    success({
      claimed: true,
      xp_gained: xpGained,
      new_xp: updated.xp,
      new_level: level,
      leveled_up: level > updated.level,
      streak_days: updated.streakDays,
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
