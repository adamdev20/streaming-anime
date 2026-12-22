import { eq } from 'drizzle-orm';
import { getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { createDb } from '../db/client';
import { profiles, sessions, users } from '../db/schema';
import { jsonError } from '../lib/http';
import {
  hashToken,
  SESSION_COOKIE,
  SESSION_REFRESH_THRESHOLD_MS,
  SESSION_TTL_MS,
} from '../lib/session';
import type { AppEnv } from '../types';

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return jsonError(c, 'UNAUTHORIZED', 'Belum login');

  const db = createDb(c.env.DB);
  const sessionId = await hashToken(token);
  const now = Date.now();

  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      userId: users.id,
      email: users.email,
      username: users.username,
      createdAt: users.createdAt,
      profile: profiles,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(sessions.id, sessionId))
    .limit(1);

  const row = rows[0];
  if (!row || row.expiresAt <= now) {
    if (row) await db.delete(sessions).where(eq(sessions.id, sessionId));
    return jsonError(c, 'UNAUTHORIZED', 'Sesi tidak valid atau kedaluwarsa');
  }

  // Sliding expiry: only write when less than 15 days remain.
  if (row.expiresAt - now < SESSION_REFRESH_THRESHOLD_MS) {
    await db
      .update(sessions)
      .set({ expiresAt: now + SESSION_TTL_MS })
      .where(eq(sessions.id, sessionId));
  }

  c.set('auth', {
    sessionId: row.sessionId,
    user: {
      id: row.userId,
      email: row.email,
      username: row.username,
      createdAt: row.createdAt,
    },
    profile: row.profile,
  });

  return next();
});
