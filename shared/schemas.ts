import { z } from 'zod';

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const MAX_COMMENT_LENGTH = 500;
export const MAX_AVATAR_URL_LENGTH = 500;

export const AVATAR_PRESETS = [
  'preset:cherry',
  'preset:ocean',
  'preset:sunset',
  'preset:forest',
  'preset:grape',
  'preset:mono',
] as const;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Email tidak valid'));

export const usernameSchema = z
  .string()
  .trim()
  .regex(USERNAME_PATTERN, 'Username 3-20 karakter, hanya huruf, angka, dan _');

export const passwordSchema = z
  .string()
  .min(8, 'Password minimal 8 karakter')
  .max(200, 'Password maksimal 200 karakter');

export const registerSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password wajib diisi').max(200),
});

export const avatarUrlSchema = z.union([
  z.enum(AVATAR_PRESETS),
  z
    .string()
    .trim()
    .max(MAX_AVATAR_URL_LENGTH, 'URL avatar terlalu panjang')
    .pipe(z.url({ protocol: /^https$/, message: 'URL avatar harus https://' })),
]);

export const profileUpdateSchema = z
  .object({
    username: usernameSchema.optional(),
    avatar_url: avatarUrlSchema.optional(),
  })
  .refine((v) => v.username !== undefined || v.avatar_url !== undefined, {
    message: 'Tidak ada perubahan',
  });

export const watchlistItemSchema = z.object({
  anime_slug: z.string().trim().min(1).max(200),
  anime_title: z.string().trim().min(1).max(300),
  poster_url: z.string().trim().max(1000).nullish(),
  source: z.enum(['anime', 'donghua']).optional().default('anime'),
});

export const historyUpsertSchema = z.object({
  anime_slug: z.string().trim().min(1).max(200),
  anime_title: z.string().trim().min(1).max(300),
  poster_url: z.string().trim().max(1000).nullish(),
  source: z.enum(['anime', 'donghua']).optional().default('anime'),
  episode_slug: z.string().trim().min(1).max(300),
  episode_number: z.string().trim().min(1).max(50),
});

export const xpClaimSchema = z.object({
  anime_slug: z.string().trim().min(1).max(200),
  episode_slug: z.string().trim().min(1).max(300),
});

export const listCreateSchema = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi').max(80),
  description: z.string().trim().max(300).optional(),
});

export const listItemSchema = z.object({
  anime_slug: z.string().trim().min(1).max(200),
  anime_title: z.string().trim().min(1).max(300),
  poster_url: z.string().trim().max(1000).nullish(),
  source: z.enum(['anime', 'donghua']).optional().default('anime'),
});

export const commentCreateSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Komentar tidak boleh kosong')
    .max(MAX_COMMENT_LENGTH, `Komentar maksimal ${MAX_COMMENT_LENGTH} karakter`),
  is_spoiler: z.boolean().optional().default(false),
});

export const leaderboardQuerySchema = z.object({
  mode: z.enum(['all', 'weekly']).optional().default('all'),
});

export const slugParamSchema = z.string().trim().min(1).max(300);

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type HistoryInput = z.infer<typeof historyUpsertSchema>;
export type CommentInput = z.infer<typeof commentCreateSchema>;
