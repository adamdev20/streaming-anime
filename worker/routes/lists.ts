import { and, desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { listCreateSchema, listItemSchema } from '../../shared/schemas';
import { createDb } from '../db/client';
import { customListItems, customLists } from '../db/schema';
import { jsonError, readJson } from '../lib/http';
import { success } from '../lib/response';
import { requireAuth } from '../middleware/auth';
import type { AppEnv } from '../types';

export const listRoutes = new Hono<AppEnv>();

// Auth hanya untuk rute yang terdaftar; path tak dikenal tetap JSON 404.
listRoutes.use('/', requireAuth);
listRoutes.use('/:id', requireAuth);
listRoutes.use('/:id/items', requireAuth);
listRoutes.use('/:id/items/:itemId', requireAuth);

listRoutes.get('/', async (c) => {
  const db = createDb(c.env.DB);
  const userId = c.get('auth').user.id;
  const lists = await db
    .select()
    .from(customLists)
    .where(eq(customLists.userId, userId))
    .orderBy(desc(customLists.createdAt));

  const items =
    lists.length > 0
      ? await db
          .select()
          .from(customListItems)
          .where(
            inArray(
              customListItems.listId,
              lists.map((l) => l.id)
            )
          )
          .orderBy(desc(customListItems.addedAt))
      : [];

  const grouped = lists.map((list) => ({
    ...list,
    items: items.filter((item) => item.listId === list.id),
  }));
  return c.json(success({ lists: grouped }));
});

listRoutes.post('/', async (c) => {
  const parsed = listCreateSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return jsonError(c, 'VALIDATION_ERROR', 'Data daftar tidak valid', parsed.error.issues);
  }
  const db = createDb(c.env.DB);
  const record = {
    id: crypto.randomUUID(),
    userId: c.get('auth').user.id,
    title: parsed.data.title,
    description: parsed.data.description || null,
    createdAt: Date.now(),
  };
  await db.insert(customLists).values(record);
  return c.json(success({ list: { ...record, items: [] } }), 201);
});

listRoutes.delete('/:id', async (c) => {
  const db = createDb(c.env.DB);
  const id = c.req.param('id');
  const [existing] = await db
    .select({ id: customLists.id })
    .from(customLists)
    .where(and(eq(customLists.id, id), eq(customLists.userId, c.get('auth').user.id)))
    .limit(1);
  if (!existing) return jsonError(c, 'NOT_FOUND', 'Daftar tidak ditemukan');
  await db.delete(customLists).where(eq(customLists.id, id));
  return c.json(success({ deleted: true }));
});

listRoutes.post('/:id/items', async (c) => {
  const parsed = listItemSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return jsonError(c, 'VALIDATION_ERROR', 'Data item tidak valid', parsed.error.issues);
  }
  const db = createDb(c.env.DB);
  const listId = c.req.param('id');
  const [existing] = await db
    .select({ id: customLists.id })
    .from(customLists)
    .where(and(eq(customLists.id, listId), eq(customLists.userId, c.get('auth').user.id)))
    .limit(1);
  if (!existing) return jsonError(c, 'NOT_FOUND', 'Daftar tidak ditemukan');

  await db
    .insert(customListItems)
    .values({
      id: crypto.randomUUID(),
      listId,
      animeSlug: parsed.data.anime_slug,
      animeTitle: parsed.data.anime_title,
      posterUrl: parsed.data.poster_url ?? null,
      source: parsed.data.source,
      addedAt: Date.now(),
    })
    .onConflictDoNothing();
  return c.json(success({ added: true }), 201);
});

listRoutes.delete('/:id/items/:itemId', async (c) => {
  const db = createDb(c.env.DB);
  const listId = c.req.param('id');
  const itemId = c.req.param('itemId');
  const [existing] = await db
    .select({ id: customLists.id })
    .from(customLists)
    .where(and(eq(customLists.id, listId), eq(customLists.userId, c.get('auth').user.id)))
    .limit(1);
  if (!existing) return jsonError(c, 'NOT_FOUND', 'Daftar tidak ditemukan');
  await db
    .delete(customListItems)
    .where(and(eq(customListItems.id, itemId), eq(customListItems.listId, listId)));
  return c.json(success({ deleted: true }));
});
