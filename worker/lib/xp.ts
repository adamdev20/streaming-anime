export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
export const XP_PER_EPISODE = 50;
export const STREAK_BONUS_XP = 20;
export const LEVEL_STEP_XP = 100;

/** Calendar date (YYYY-MM-DD) in WIB for the given epoch millis. */
export function wibDate(now: number): string {
  return new Date(now + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** ISO-8601 week key, e.g. "2026-W51", computed from a date string. */
export function isoWeekKey(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function levelForXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / LEVEL_STEP_XP)) + 1;
}

export interface StreakInput {
  lastWatchedDate: string | null;
  streakDays: number;
  today: string;
}

export interface StreakResult {
  streakDays: number;
  isContinuation: boolean;
}

export function nextStreak({ lastWatchedDate, streakDays, today }: StreakInput): StreakResult {
  if (lastWatchedDate === today) {
    return { streakDays: Math.max(1, streakDays), isContinuation: false };
  }
  if (lastWatchedDate === addDays(today, -1)) {
    return { streakDays: streakDays + 1, isContinuation: true };
  }
  return { streakDays: 1, isContinuation: false };
}

export interface ClaimInput {
  xp: number;
  level: number;
  weeklyXp: number;
  weeklyXpWeek: string | null;
  streakDays: number;
  lastWatchedDate: string | null;
  totalEpisodesWatched: number;
  now: number;
}

export interface ClaimResult {
  xpGained: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
  weeklyXp: number;
  weeklyXpWeek: string;
  streakDays: number;
  lastWatchedDate: string;
  totalEpisodesWatched: number;
}

/** Pure computation of profile updates for a first-time episode claim. */
export function computeClaim(input: ClaimInput): ClaimResult {
  const today = wibDate(input.now);
  const week = isoWeekKey(today);
  const baseWeekly = input.weeklyXpWeek === week ? input.weeklyXp : 0;

  const streak = nextStreak({
    lastWatchedDate: input.lastWatchedDate,
    streakDays: input.streakDays,
    today,
  });

  const xpGained = XP_PER_EPISODE + (streak.isContinuation ? STREAK_BONUS_XP : 0);
  const newXp = input.xp + xpGained;
  const newLevel = levelForXp(newXp);

  return {
    xpGained,
    newXp,
    newLevel,
    leveledUp: newLevel > input.level,
    weeklyXp: baseWeekly + xpGained,
    weeklyXpWeek: week,
    streakDays: streak.streakDays,
    lastWatchedDate: today,
    totalEpisodesWatched: input.totalEpisodesWatched + 1,
  };
}
