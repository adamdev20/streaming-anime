import { describe, expect, it } from 'vitest';
import {
  addDays,
  computeClaim,
  isoWeekKey,
  levelForXp,
  nextStreak,
  wibDate,
} from '../worker/lib/xp';

const NOON_WIB = Date.UTC(2026, 11, 21, 5, 0, 0); // 2026-12-21 12:00 WIB

describe('wibDate', () => {
  it('uses WIB offset (UTC+7)', () => {
    expect(wibDate(Date.UTC(2026, 11, 20, 18, 0, 0))).toBe('2026-12-21');
    expect(wibDate(Date.UTC(2026, 11, 20, 16, 59, 0))).toBe('2026-12-20');
  });
});

describe('addDays', () => {
  it('moves across month boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('isoWeekKey', () => {
  it('formats ISO week keys', () => {
    expect(isoWeekKey('2026-12-21')).toMatch(/^2026-W\d{2}$/);
    expect(isoWeekKey('2026-01-01')).toBe(isoWeekKey('2025-12-31'));
  });
});

describe('levelForXp', () => {
  it('matches floor(sqrt(xp/100)) + 1', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(399)).toBe(2);
    expect(levelForXp(400)).toBe(3);
    expect(levelForXp(-5)).toBe(1);
  });
});

describe('nextStreak', () => {
  it('starts at 1 with no history', () => {
    expect(nextStreak({ lastWatchedDate: null, streakDays: 0, today: '2026-12-21' })).toEqual({
      streakDays: 1,
      isContinuation: false,
    });
  });
  it('increments when watched yesterday', () => {
    expect(
      nextStreak({ lastWatchedDate: '2026-12-20', streakDays: 4, today: '2026-12-21' })
    ).toEqual({
      streakDays: 5,
      isContinuation: true,
    });
  });
  it('resets when gap is larger', () => {
    expect(
      nextStreak({ lastWatchedDate: '2026-12-10', streakDays: 9, today: '2026-12-21' })
    ).toEqual({
      streakDays: 1,
      isContinuation: false,
    });
  });
  it('keeps streak on same day without bonus', () => {
    expect(
      nextStreak({ lastWatchedDate: '2026-12-21', streakDays: 3, today: '2026-12-21' })
    ).toEqual({
      streakDays: 3,
      isContinuation: false,
    });
  });
});

describe('computeClaim', () => {
  const base = {
    xp: 0,
    level: 1,
    weeklyXp: 0,
    weeklyXpWeek: null,
    streakDays: 0,
    lastWatchedDate: null,
    totalEpisodesWatched: 0,
    now: NOON_WIB,
  };

  it('awards 50 XP for a first claim', () => {
    const r = computeClaim(base);
    expect(r.xpGained).toBe(50);
    expect(r.newXp).toBe(50);
    expect(r.newLevel).toBe(1);
    expect(r.streakDays).toBe(1);
    expect(r.weeklyXp).toBe(50);
    expect(r.lastWatchedDate).toBe('2026-12-21');
  });

  it('adds streak bonus when yesterday was watched', () => {
    const r = computeClaim({
      ...base,
      xp: 50,
      streakDays: 1,
      lastWatchedDate: '2026-12-20',
      totalEpisodesWatched: 1,
    });
    expect(r.xpGained).toBe(70);
    expect(r.newXp).toBe(120);
    expect(r.newLevel).toBe(2);
    expect(r.leveledUp).toBe(true);
    expect(r.streakDays).toBe(2);
  });

  it('resets weekly XP on a new week', () => {
    const r = computeClaim({ ...base, weeklyXp: 500, weeklyXpWeek: '2000-W01' });
    expect(r.weeklyXp).toBe(50);
    expect(r.weeklyXpWeek).toBe(isoWeekKey('2026-12-21'));
  });

  it('keeps weekly XP inside the same week', () => {
    const week = isoWeekKey('2026-12-21');
    const r = computeClaim({ ...base, weeklyXp: 500, weeklyXpWeek: week });
    expect(r.weeklyXp).toBe(550);
  });
});
