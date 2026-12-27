import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull().unique(),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [uniqueIndex('users_username_nocase').on(sql`lower(${t.username})`)]
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
    ua: text('ua'),
    ip: text('ip'),
  },
  (t) => [
    index('sessions_user_id_idx').on(t.userId),
    index('sessions_expires_at_idx').on(t.expiresAt),
  ]
);

export const profiles = sqliteTable('profiles', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  avatarUrl: text('avatar_url').notNull(),
  xp: integer('xp').notNull().default(0),
  weeklyXp: integer('weekly_xp').notNull().default(0),
  weeklyXpWeek: text('weekly_xp_week'),
  level: integer('level').notNull().default(1),
  totalEpisodesWatched: integer('total_episodes_watched').notNull().default(0),
  streakDays: integer('streak_days').notNull().default(0),
  lastWatchedDate: text('last_watched_date'),
  updatedAt: integer('updated_at').notNull(),
});

export const watchHistory = sqliteTable(
  'watch_history',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    animeSlug: text('anime_slug').notNull(),
    animeTitle: text('anime_title').notNull(),
    posterUrl: text('poster_url'),
    source: text('source', { enum: ['anime', 'donghua'] })
      .notNull()
      .default('anime'),
    episodeSlug: text('episode_slug').notNull(),
    episodeNumber: text('episode_number').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('watch_history_user_anime_unique').on(t.userId, t.animeSlug),
    index('watch_history_user_updated_idx').on(t.userId, t.updatedAt),
  ]
);

export const watchlist = sqliteTable(
  'watchlist',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    animeSlug: text('anime_slug').notNull(),
    animeTitle: text('anime_title').notNull(),
    posterUrl: text('poster_url'),
    source: text('source', { enum: ['anime', 'donghua'] })
      .notNull()
      .default('anime'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('watchlist_user_anime_unique').on(t.userId, t.animeSlug),
    index('watchlist_user_created_idx').on(t.userId, t.createdAt),
  ]
);

export const customLists = sqliteTable(
  'custom_lists',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('custom_lists_user_idx').on(t.userId)]
);

export const customListItems = sqliteTable(
  'custom_list_items',
  {
    id: text('id').primaryKey(),
    listId: text('list_id')
      .notNull()
      .references(() => customLists.id, { onDelete: 'cascade' }),
    animeSlug: text('anime_slug').notNull(),
    animeTitle: text('anime_title').notNull(),
    posterUrl: text('poster_url'),
    source: text('source', { enum: ['anime', 'donghua'] })
      .notNull()
      .default('anime'),
    addedAt: integer('added_at').notNull(),
  },
  (t) => [
    uniqueIndex('custom_list_items_list_anime_unique').on(t.listId, t.animeSlug),
    index('custom_list_items_list_idx').on(t.listId),
  ]
);

export const episodeComments = sqliteTable(
  'episode_comments',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    episodeSlug: text('episode_slug').notNull(),
    content: text('content').notNull(),
    isSpoiler: integer('is_spoiler').notNull().default(0),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('episode_comments_episode_created_idx').on(t.episodeSlug, t.createdAt)]
);

export const episodeXpClaims = sqliteTable(
  'episode_xp_claims',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    animeSlug: text('anime_slug').notNull(),
    episodeSlug: text('episode_slug').notNull(),
    xpEarned: integer('xp_earned').notNull(),
    claimedAt: integer('claimed_at').notNull(),
  },
  (t) => [
    uniqueIndex('episode_xp_claims_user_episode_unique').on(t.userId, t.episodeSlug),
    index('episode_xp_claims_user_anime_idx').on(t.userId, t.animeSlug),
  ]
);

export const authAttempts = sqliteTable(
  'auth_attempts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    scope: text('scope').notNull(),
    key: text('key').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('auth_attempts_scope_key_created_idx').on(t.scope, t.key, t.createdAt)]
);

export type User = typeof users.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Comment = typeof episodeComments.$inferSelect;
