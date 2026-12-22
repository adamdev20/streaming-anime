import { desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { leaderboardQuerySchema } from '../../shared/schemas';
import { createDb } from '../db/client';
import { profiles, users } from '../db/schema';
import { success } from '../lib/response';
import { isoWeekKey, wibDate } from '../lib/xp';
import type { AppEnv } from '../types';

export const leaderboardRoutes = new Hono<AppEnv>();

leaderboardRoutes.get('/', async (c) => {
  const parsed = leaderboardQuerySchema.safeParse({ mode: c.req.query('mode') });
  const mode = parsed.success ? parsed.data.mode : 'all';
  const db = createDb(c.env.DB);

  const rows = await db
    .select({
      username: users.username,
      avatar_url: profiles.avatarUrl,
      xp: profiles.xp,
      weekly_xp: profiles.weeklyXp,
      level: profiles.level,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(
      mode === 'weekly' ? eq(profiles.weeklyXpWeek, isoWeekKey(wibDate(Date.now()))) : undefined
    )
    .orderBy(mode === 'weekly' ? desc(profiles.weeklyXp) : desc(profiles.xp))
    .limit(100);

  return c.json(
    success({
      mode,
      leaders: rows.map((row, i) => ({ rank: i + 1, ...row })),
    })
  );
});
