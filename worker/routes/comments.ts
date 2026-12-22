import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { commentCreateSchema } from '../../shared/schemas';
import { createDb } from '../db/client';
import { episodeComments, profiles, users } from '../db/schema';
import { clientIp, jsonError, readJson } from '../lib/http';
import { consumeRateLimit } from '../lib/rateLimit';
import { success } from '../lib/response';
import { requireAuth } from '../middleware/auth';
import type { AppEnv } from '../types';

export const commentRoutes = new Hono<AppEnv>();

const COMMENT_LIMIT = 100;

commentRoutes.get('/episodes/:episodeSlug/comments', async (c) => {
  const db = createDb(c.env.DB);
  const episodeSlug = decodeURIComponent(c.req.param('episodeSlug'));
  const rows = await db
    .select({
      id: episodeComments.id,
      content: episodeComments.content,
      is_spoiler: episodeComments.isSpoiler,
      created_at: episodeComments.createdAt,
      username: users.username,
      avatar_url: profiles.avatarUrl,
      level: profiles.level,
    })
    .from(episodeComments)
    .innerJoin(users, eq(users.id, episodeComments.userId))
    .leftJoin(profiles, eq(profiles.userId, episodeComments.userId))
    .where(eq(episodeComments.episodeSlug, episodeSlug))
    .orderBy(desc(episodeComments.createdAt))
    .limit(COMMENT_LIMIT);
  return c.json(success({ comments: rows }));
});

commentRoutes.post('/episodes/:episodeSlug/comments', requireAuth, async (c) => {
  const parsed = commentCreateSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return jsonError(c, 'VALIDATION_ERROR', 'Komentar tidak valid', parsed.error.issues);
  }
  const db = createDb(c.env.DB);
  const userId = c.get('auth').user.id;

  const limit = await consumeRateLimit(db, 'comment', `${userId}:${clientIp(c)}`);
  if (!limit.allowed) {
    return jsonError(c, 'RATE_LIMITED', 'Terlalu banyak komentar. Coba lagi sebentar.');
  }

  const record = {
    id: crypto.randomUUID(),
    userId,
    episodeSlug: decodeURIComponent(c.req.param('episodeSlug')),
    content: parsed.data.content,
    isSpoiler: parsed.data.is_spoiler ? 1 : 0,
    createdAt: Date.now(),
  };
  await db.insert(episodeComments).values(record);
  return c.json(
    success({
      comment: {
        id: record.id,
        content: record.content,
        is_spoiler: record.isSpoiler,
        created_at: record.createdAt,
        username: c.get('auth').user.username,
        avatar_url: c.get('auth').profile.avatarUrl,
        level: c.get('auth').profile.level,
      },
    }),
    201
  );
});

commentRoutes.delete('/comments/:id', requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const id = c.req.param('id');
  const [existing] = await db
    .select({ userId: episodeComments.userId })
    .from(episodeComments)
    .where(eq(episodeComments.id, id))
    .limit(1);
  if (!existing) return jsonError(c, 'NOT_FOUND', 'Komentar tidak ditemukan');
  if (existing.userId !== c.get('auth').user.id) {
    return jsonError(c, 'FORBIDDEN', 'Tidak boleh menghapus komentar orang lain');
  }
  await db
    .delete(episodeComments)
    .where(and(eq(episodeComments.id, id), eq(episodeComments.userId, existing.userId)));
  return c.json(success({ deleted: true }));
});
