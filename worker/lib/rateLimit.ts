import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { Db } from '../db/client';
import { authAttempts } from '../db/schema';

const WINDOW_MS: Record<string, number> = {
  login: 10 * 60 * 1000,
  register: 60 * 60 * 1000,
  comment: 60 * 1000,
  loginIp: 10 * 60 * 1000,
  claim: 40 * 1000,
  claimDay: 24 * 60 * 60 * 1000,
};

const LIMITS: Record<string, number> = {
  login: 10,
  register: 5,
  comment: 5,
  loginIp: 30,
  claim: 1,
  claimDay: 40,
};

const DAY_MS = 24 * 60 * 60 * 1000;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/** Count hits in scope+key within the window, and record this attempt. */
export async function consumeRateLimit(
  db: Db,
  scope: keyof typeof LIMITS,
  key: string,
  now = Date.now()
): Promise<RateLimitResult> {
  const windowMs = WINDOW_MS[scope];
  const limit = LIMITS[scope];
  const since = now - windowMs;

  // Lazy cleanup of old rows.
  await db.delete(authAttempts).where(lt(authAttempts.createdAt, now - DAY_MS));

  const rows = await db
    .select({ createdAt: authAttempts.createdAt })
    .from(authAttempts)
    .where(
      and(
        eq(authAttempts.scope, scope),
        eq(authAttempts.key, key),
        gt(authAttempts.createdAt, since)
      )
    )
    .orderBy(authAttempts.createdAt);

  if (rows.length >= limit) {
    const oldest = rows[0].createdAt;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  await db.insert(authAttempts).values({
    scope,
    key,
    createdAt: now,
  });
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function countAttempts(
  db: Db,
  scope: string,
  key: string,
  now = Date.now()
): Promise<number> {
  const windowMs = WINDOW_MS[scope] ?? 60_000;
  const res = await db
    .select({ n: sql<number>`count(*)` })
    .from(authAttempts)
    .where(
      and(
        eq(authAttempts.scope, scope),
        eq(authAttempts.key, key),
        gt(authAttempts.createdAt, now - windowMs)
      )
    );
  return Number(res[0]?.n ?? 0);
}
