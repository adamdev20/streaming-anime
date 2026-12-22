import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../worker/lib/password';
import { hashToken, randomToken, sessionCookie } from '../worker/lib/session';

describe('password hashing (PBKDF2 100k)', () => {
  it('round-trips and rejects wrong passwords', async () => {
    const stored = await hashPassword('correct horse');
    expect(stored.startsWith('pbkdf2$sha256$100000$')).toBe(true);
    expect(await verifyPassword('correct horse', stored)).toBe(true);
    expect(await verifyPassword('wrong', stored)).toBe(false);
  });
  it('uses a random salt per hash', async () => {
    const a = await hashPassword('same');
    const b = await hashPassword('same');
    expect(a).not.toBe(b);
  });
  it('rejects malformed hashes', async () => {
    expect(await verifyPassword('x', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('x', 'pbkdf2$sha256$0$AAAA$AAAA')).toBe(false);
  });
});

describe('session tokens', () => {
  it('generates url-safe 32-byte tokens', () => {
    const t = randomToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(randomToken()).not.toBe(t);
  });
  it('hashes deterministically with SHA-256 hex', async () => {
    const t = randomToken();
    const h = await hashToken(t);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashToken(t)).toBe(h);
    expect(await hashToken(randomToken())).not.toBe(h);
  });
  it('sets cookie flags and Secure only on https', () => {
    expect(sessionCookie('abc', true, 60)).toContain('Secure');
    expect(sessionCookie('abc', false, 60)).not.toContain('Secure');
    expect(sessionCookie('abc', true, 60)).toContain('HttpOnly');
    expect(sessionCookie('abc', true, 60)).toContain('SameSite=Lax');
  });
});
