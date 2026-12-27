import { eq, sql } from 'drizzle-orm';
import { type Context, Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { loginSchema, registerSchema } from '../../shared/schemas';
import { createDb } from '../db/client';
import { profiles, sessions, users } from '../db/schema';
import { clientIp, jsonError, readJson } from '../lib/http';
import { hashPassword, verifyPassword } from '../lib/password';
import { consumeRateLimit } from '../lib/rateLimit';
import { success } from '../lib/response';
import {
  hashToken,
  isSecureRequest,
  randomToken,
  SESSION_COOKIE,
  SESSION_TTL_MS,
} from '../lib/session';
import { isoWeekKey, wibDate } from '../lib/xp';
import { requireAuth } from '../middleware/auth';
import type { AppEnv } from '../types';

const DEFAULT_AVATAR = 'preset:cherry';

export const authRoutes = new Hono<AppEnv>();

type Db = ReturnType<typeof createDb>;

export function publicUser(user: typeof users.$inferSelect, profile: typeof profiles.$inferSelect) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    created_at: user.createdAt,
    profile: {
      avatar_url: profile.avatarUrl,
      xp: profile.xp,
      weekly_xp: profile.weeklyXpWeek === isoWeekKey(wibDate(Date.now())) ? profile.weeklyXp : 0,
      level: profile.level,
      total_episodes_watched: profile.totalEpisodesWatched,
      streak_days: profile.streakDays,
      last_watched_date: profile.lastWatchedDate,
    },
  };
}

async function createSession(db: Db, userId: string, c: Context<AppEnv>) {
  const token = randomToken();
  const sessionId = await hashToken(token);
  const now = Date.now();
  await db.insert(sessions).values({
    id: sessionId,
    userId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
    ua: c.req.header('User-Agent')?.slice(0, 300) ?? null,
    ip: clientIp(c),
  });
  setCookie(c, SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: isSecureRequest(c.req.url),
    maxAge: SESSION_TTL_MS / 1000,
  });
}

authRoutes.post('/register', async (c) => {
  const parsed = registerSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return jsonError(c, 'VALIDATION_ERROR', 'Data pendaftaran tidak valid', parsed.error.issues);
  }
  const { email, username, password } = parsed.data;
  const db = createDb(c.env.DB);

  const limit = await consumeRateLimit(db, 'register', clientIp(c));
  if (!limit.allowed) {
    return jsonError(c, 'RATE_LIMITED', 'Terlalu banyak percobaan. Coba lagi nanti.');
  }

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`${users.email} = ${email} OR lower(${users.username}) = lower(${username})`)
    .limit(1);
  if (existing.length > 0) {
    return jsonError(c, 'CONFLICT', 'Email atau username sudah dipakai');
  }

  const now = Date.now();
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(password);

  try {
    await db.batch([
      db.insert(users).values({
        id: userId,
        email,
        username,
        passwordHash,
        createdAt: now,
        updatedAt: now,
      }),
      db.insert(profiles).values({ userId, avatarUrl: DEFAULT_AVATAR, updatedAt: now }),
    ]);
  } catch (err) {
    console.error('[auth] register insert failed', err);
    return jsonError(c, 'CONFLICT', 'Email atau username sudah dipakai');
  }

  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  await createSession(db, userId, c);
  return c.json(success({ user: publicUser(user, profile) }), 201);
});

authRoutes.post('/login', async (c) => {
  const parsed = loginSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return jsonError(c, 'VALIDATION_ERROR', 'Data login tidak valid', parsed.error.issues);
  }
  const { email, password } = parsed.data;
  const db = createDb(c.env.DB);

  const ipLimit = await consumeRateLimit(db, 'loginIp', clientIp(c));
  if (!ipLimit.allowed) {
    return jsonError(c, 'RATE_LIMITED', 'Terlalu banyak percobaan login. Coba lagi nanti.');
  }

  const limit = await consumeRateLimit(db, 'login', `${clientIp(c)}:${email}`);
  if (!limit.allowed) {
    return jsonError(c, 'RATE_LIMITED', 'Terlalu banyak percobaan login. Coba lagi nanti.');
  }

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return jsonError(c, 'UNAUTHORIZED', 'Email atau password salah');
  }

  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);
  await createSession(db, user.id, c);
  return c.json(success({ user: publicUser(user, profile) }));
});

authRoutes.post('/logout', requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  await db.delete(sessions).where(eq(sessions.id, c.get('auth').sessionId));
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: isSecureRequest(c.req.url) });
  return c.json(success({ logged_out: true }));
});

authRoutes.get('/me', requireAuth, async (c) => {
  const { user, profile } = c.get('auth');
  const db = createDb(c.env.DB);
  const [row] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  return c.json(success({ user: publicUser(row, profile) }));
});
