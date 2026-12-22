import { describe, expect, it } from 'vitest';
import {
  avatarUrlSchema,
  commentCreateSchema,
  loginSchema,
  registerSchema,
} from '../shared/schemas';

describe('registerSchema', () => {
  it('accepts a valid payload and normalizes email', () => {
    const r = registerSchema.parse({
      email: '  User@Example.COM ',
      username: 'otaku_01',
      password: 'rahasia123',
    });
    expect(r.email).toBe('user@example.com');
  });
  it('rejects short usernames and bad chars', () => {
    expect(
      registerSchema.safeParse({ email: 'a@b.co', username: 'ab', password: '12345678' }).success
    ).toBe(false);
    expect(
      registerSchema.safeParse({ email: 'a@b.co', username: 'bad name', password: '12345678' })
        .success
    ).toBe(false);
  });
  it('rejects short passwords', () => {
    expect(
      registerSchema.safeParse({ email: 'a@b.co', username: 'abc', password: 'short' }).success
    ).toBe(false);
  });
});

describe('loginSchema', () => {
  it('lowercases email', () => {
    expect(loginSchema.parse({ email: 'A@B.CO', password: 'x' }).email).toBe('a@b.co');
  });
});

describe('avatarUrlSchema', () => {
  it('accepts presets and https URLs', () => {
    expect(avatarUrlSchema.safeParse('preset:ocean').success).toBe(true);
    expect(avatarUrlSchema.safeParse('https://cdn.example.com/a.png').success).toBe(true);
  });
  it('rejects http, javascript and unknown presets', () => {
    expect(avatarUrlSchema.safeParse('http://cdn.example.com/a.png').success).toBe(false);
    expect(avatarUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
    expect(avatarUrlSchema.safeParse('preset:nope').success).toBe(false);
  });
});

describe('commentCreateSchema', () => {
  it('enforces 500 chars and defaults spoiler', () => {
    const r = commentCreateSchema.parse({ content: 'halo' });
    expect(r.is_spoiler).toBe(false);
    expect(commentCreateSchema.safeParse({ content: 'x'.repeat(501) }).success).toBe(false);
    expect(commentCreateSchema.safeParse({ content: '   ' }).success).toBe(false);
  });
});
