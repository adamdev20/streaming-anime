import type React from 'react';
import { useState } from 'react';
import { Crown, Trophy } from '@/components/common/icons';
import { Avatar } from '@/components/layout/Navbar';
import { useAuth } from '@/features/auth/AuthProvider';
import { getApiErrorMessage } from '@/lib/api';
import { useLeaderboard } from '@/lib/user-queries';
import { getRankTier, type LeaderboardEntry } from '@/lib/user-types';

/**
 * Peringkat global/mingguan. API hanya mengirim username, avatar, xp,
 * weekly_xp, dan level (tanpa id), jadi posisi "kamu" dicocokkan lewat username.
 */
export const LeaderboardPage: React.FC = () => {
  const [mode, setMode] = useState<'all' | 'weekly'>('all');
  const { profile } = useAuth();
  const leaderboardQuery = useLeaderboard(mode);

  const leaders: LeaderboardEntry[] = leaderboardQuery.data?.leaders ?? [];
  const top3 = leaders.slice(0, 3);
  const rest = leaders.slice(3);

  const myIndex = profile ? leaders.findIndex((u) => u.username === profile.username) : -1;
  const myEntry = myIndex >= 0 ? leaders[myIndex] : null;
  const userAbove = myIndex > 0 ? leaders[myIndex - 1] : null;
  const xpGap =
    myEntry && userAbove
      ? (mode === 'weekly' ? userAbove.weekly_xp - myEntry.weekly_xp : userAbove.xp - myEntry.xp) +
        1
      : 0;
  const error = leaderboardQuery.error ? getApiErrorMessage(leaderboardQuery.error) : null;

  const podiumTone = (rank: number) =>
    rank === 1 ? 'border-amber-400/40' : rank === 2 ? 'border-slate-400/30' : 'border-amber-700/30';

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-36 pt-20 sm:px-6 sm:pt-24 lg:px-10 lg:pb-24">
      <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <Trophy className="h-6 w-6 shrink-0 text-brand" />
          <div>
            <h1 className="font-display text-lg font-bold text-content sm:text-xl">
              Peringkat Penonton
            </h1>
            <p className="text-xs text-muted">
              Tonton episode baru (+50 XP) untuk naik level &amp; gelar
            </p>
          </div>
        </div>

        <div className="flex w-fit rounded-md border border-hairline bg-surface p-1 text-xs">
          {(['all', 'weekly'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`rounded px-3.5 py-1.5 transition-colors ${
                mode === m ? 'bg-brand font-semibold text-white' : 'text-muted hover:text-content'
              }`}
            >
              {m === 'all' ? 'Sepanjang masa' : 'Minggu ini'}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-brand/40 bg-brand-soft p-4 text-xs text-content sm:text-sm">
          {error}
        </div>
      )}

      {leaderboardQuery.isPending ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="skeleton h-44 w-full" />
            ))}
          </div>
          <div className="skeleton h-40 w-full" />
        </div>
      ) : (
        <>
          {top3.length > 0 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {top3.map((user, idx) => {
                const rankNum = idx + 1;
                const tier = getRankTier(user.level);
                const displayXp = mode === 'weekly' ? user.weekly_xp : user.xp;
                return (
                  <div
                    key={`${user.rank}-${user.username}`}
                    className={`relative flex flex-col items-center rounded-lg border bg-surface p-5 text-center ${podiumTone(rankNum)}`}
                  >
                    <span className="absolute left-4 top-3.5 text-xs font-extrabold text-muted">
                      #{rankNum}
                    </span>
                    {rankNum === 1 && <Crown className="mb-1 h-6 w-6 text-amber-400" />}
                    <Avatar
                      profile={{ avatar_url: user.avatar_url ?? '', username: user.username }}
                      className={`mb-2.5 h-16 w-16 rounded-full object-cover ${tier.ringClass}`}
                    />
                    <p className="max-w-full truncate text-sm font-bold text-content">
                      {user.username}
                    </p>
                    <span
                      className={`mt-1 rounded-sm border px-2 py-0.5 text-[11px] ${tier.badgeClass}`}
                    >
                      Lv.{user.level} • {tier.title}
                    </span>
                    <p className="mt-2.5 text-base font-extrabold text-brand">
                      {displayXp.toLocaleString()} XP
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="overflow-hidden rounded-lg border border-hairline bg-surface">
            {rest.map((user, idx) => {
              const rankNum = idx + 4;
              const tier = getRankTier(user.level);
              const displayXp = mode === 'weekly' ? user.weekly_xp : user.xp;
              return (
                <div
                  key={`${user.rank}-${user.username}`}
                  className="flex items-center justify-between gap-3 border-b border-hairline px-3.5 py-3 transition-colors last:border-b-0 hover:bg-surface-2 sm:px-5 sm:py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
                    <span className="w-6 shrink-0 text-center text-xs font-bold text-muted sm:w-7">
                      #{rankNum}
                    </span>
                    <Avatar
                      profile={{ avatar_url: user.avatar_url ?? '', username: user.username }}
                      className={`h-9 w-9 shrink-0 rounded-full object-cover sm:h-10 sm:w-10 ${tier.ringClass}`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-content sm:text-sm">
                        {user.username}
                      </p>
                      <span
                        className={`mt-0.5 inline-block rounded-sm border px-2 py-0.5 text-[11px] ${tier.badgeClass}`}
                      >
                        Lv.{user.level} • {tier.title}
                      </span>
                    </div>
                  </div>

                  <p className="shrink-0 text-xs font-bold text-brand sm:text-sm">
                    {displayXp.toLocaleString()} XP
                  </p>
                </div>
              );
            })}

            {leaders.length === 0 && (
              <div className="p-8 text-center text-xs text-muted">
                Belum ada data peringkat. Masuk dan mulai tonton untuk menjadi #1!
              </div>
            )}
          </div>
        </>
      )}

      {profile && myEntry && (
        <div className="pointer-events-none fixed inset-x-3 bottom-20 z-40 flex justify-center lg:bottom-5">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-md border border-brand/40 bg-page/95 px-4 py-2 text-center text-[11px] backdrop-blur-md sm:text-xs">
            <span className="font-bold text-brand">Peringkat Kamu: #{myIndex + 1}</span>
            {userAbove ? (
              <span className="text-muted">
                • Kurang <strong className="text-content">{xpGap} XP</strong> salip{' '}
                {userAbove.username}
              </span>
            ) : (
              <span className="font-semibold text-amber-300">• Kamu di puncak!</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
