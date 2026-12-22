import { eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { profileUpdateSchema } from '../../shared/schemas';
import { createDb } from '../db/client';
import { profiles, users } from '../db/schema';
import { jsonError, readJson } from '../lib/http';
import { success } from '../lib/response';
import { requireAuth } from '../middleware/auth';
import type { AppEnv } from '../types';

export const profileRoutes = new Hono<AppEnv>();

profileRoutes.use('/', requireAuth);

profileRoutes.patch('/', async (c) => {
  const parsed = profileUpdateSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return jsonError(c, 'VALIDATION_ERROR', 'Data profil tidak valid', parsed.error.issues);
  }
  const { username, avatar_url } = parsed.data;
  const db = createDb(c.env.DB);
  const current = c.get('auth');

  if (username !== undefined && username.toLowerCase() !== current.user.username.toLowerCase()) {
    const taken = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.username}) = lower(${username})`)
      .limit(1);
    if (taken.length > 0) return jsonError(c, 'CONFLICT', 'Username sudah dipakai');
  }

  const now = Date.now();
  if (username !== undefined) {
    await db.update(users).set({ username, updatedAt: now }).where(eq(users.id, current.user.id));
  }
  if (avatar_url !== undefined) {
    await db
      .update(profiles)
      .set({ avatarUrl: avatar_url, updatedAt: now })
      .where(eq(profiles.userId, current.user.id));
  }

  const [user] = await db.select().from(users).where(eq(users.id, current.user.id)).limit(1);
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, current.user.id))
    .limit(1);

  return c.json(
    success({
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        created_at: user.createdAt,
        profile: {
          avatar_url: profile.avatarUrl,
          xp: profile.xp,
          weekly_xp: profile.weeklyXp,
          level: profile.level,
          total_episodes_watched: profile.totalEpisodesWatched,
          streak_days: profile.streakDays,
          last_watched_date: profile.lastWatchedDate,
        },
      },
    })
  );
});
