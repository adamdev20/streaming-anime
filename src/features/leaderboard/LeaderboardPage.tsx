import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Camera,
  Crown,
  FolderHeart,
  LogOut,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  CustomList,
  UserProfile,
  WatchlistItem,
  getLevelProgress,
  getRankTier,
  userService,
} from '@/services/userService';
import { supabase } from '@/lib/supabase';
import { PosterImage } from '@/components/anime/PosterImage';

export const LeaderboardPage: React.FC<{ profile: UserProfile | null }> = ({ profile }) => {
  const [leaders, setLeaders] = useState<UserProfile[]>([]);
  const [mode, setMode] = useState<'all' | 'weekly'>('all');

  useEffect(() => {
    userService.getLeaderboard(mode).then(setLeaders);
  }, [mode]);

  const top3 = leaders.slice(0, 3);
  const rest = leaders.slice(3);

  const myIndex = profile ? leaders.findIndex((u) => u.id === profile.id) : -1;
  const userAbove = myIndex > 0 ? leaders[myIndex - 1] : null;
  const xpGap =
    profile && userAbove
      ? (mode === 'weekly' ? userAbove.weekly_xp - profile.weekly_xp : userAbove.xp - profile.xp) + 1
      : 0;

  return (
    <div className="pt-20 sm:pt-24 pb-36 lg:pb-28 px-3 sm:px-4 max-w-5xl mx-auto space-y-6 sm:space-y-8">
      {/* Header & Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-2.5">
          <Trophy className="w-6 h-6 text-brand shrink-0" />
          <div>
            <h1 className="text-lg sm:text-xl font-display font-bold text-white">
              Peringkat Penonton
            </h1>
            <p className="text-xs text-muted">
              Tonton episode baru (+50 XP) untuk naik level & gelar
            </p>
          </div>
        </div>

        <div className="flex self-start sm:self-auto bg-white/5 p-1 rounded-full border border-white/10 text-xs">
          <button
            onClick={() => setMode('all')}
            className={`px-3.5 sm:px-4 py-1.5 rounded-full transition ${
              mode === 'all' ? 'bg-brand text-white font-semibold' : 'text-slate-300'
            }`}
          >
            Sepanjang masa
          </button>
          <button
            onClick={() => setMode('weekly')}
            className={`px-3.5 sm:px-4 py-1.5 rounded-full transition ${
              mode === 'weekly' ? 'bg-brand text-white font-semibold' : 'text-slate-300'
            }`}
          >
            Minggu ini
          </button>
        </div>
      </div>

      {/* Top 3 Spotlight Podium */}
      {top3.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
          {top3.map((user, idx) => {
            const rankNum = idx + 1;
            const tier = getRankTier(user.level);
            const displayXp = mode === 'weekly' ? user.weekly_xp : user.xp;
            const podiumGlow =
              rankNum === 1
                ? 'border-amber-400/50 shadow-[0_0_30px_rgba(251,191,36,0.2)]'
                : rankNum === 2
                ? 'border-slate-300/40'
                : 'border-amber-700/40';
            return (
              <div
                key={user.id}
                className={`panel rounded-[24px] sm:rounded-[26px] p-4 sm:p-5 flex flex-col items-center text-center relative ${podiumGlow}`}
              >
                <span className="absolute top-3.5 left-4 text-xs font-extrabold text-slate-300">
                  #{rankNum}
                </span>
                {rankNum === 1 && <Crown className="w-6 h-6 text-amber-400 mb-1" />}
                <img
                  src={user.avatar_url}
                  alt={user.username}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover mb-2.5 ${tier.ringClass}`}
                />
                <p className="text-sm font-bold text-white truncate max-w-full">
                  {user.username}
                </p>
                <span
                  className={`mt-1 text-[11px] px-2.5 py-0.5 rounded-full border ${tier.badgeClass}`}
                >
                  Lv.{user.level} • {tier.title}
                </span>
                <p className="mt-2.5 text-sm sm:text-base font-extrabold text-brand">
                  {displayXp.toLocaleString()} XP
                </p>
                <p className="text-[11px] text-muted">
                  {user.total_episodes_watched} Episode Ditonton
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Ranks #4 - #100 List */}
      <div className="panel rounded-[22px] sm:rounded-[24px] divide-y divide-white/10 overflow-hidden">
        {rest.map((user, idx) => {
          const rankNum = idx + 4;
          const tier = getRankTier(user.level);
          const displayXp = mode === 'weekly' ? user.weekly_xp : user.xp;
          return (
            <div
              key={user.id}
              className="px-3.5 sm:px-5 py-3 sm:py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition"
            >
              <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
                <span className="w-6 sm:w-7 text-center font-bold text-xs text-muted shrink-0">
                  #{rankNum}
                </span>
                <img
                  src={user.avatar_url}
                  alt={user.username}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover shrink-0 ${tier.ringClass}`}
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-white truncate">
                    {user.username}
                  </p>
                  <span
                    className={`inline-block mt-0.5 text-[11px] px-2 py-0.5 rounded-full border ${tier.badgeClass}`}
                  >
                    Lv.{user.level} • {tier.title}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-xs sm:text-sm font-bold text-brand">
                  {displayXp.toLocaleString()} XP
                </p>
                <p className="text-[11px] sm:text-[11px] text-muted">
                  {user.total_episodes_watched} episode
                </p>
              </div>
            </div>
          );
        })}

        {leaders.length === 0 && (
          <div className="p-8 text-center text-xs text-muted">
            Belum ada data peringkat. Masuk dan mulai tonton untuk menjadi #1!
          </div>
        )}
      </div>

      {/* Sticky User Rank Bar (positioned cleanly above mobile bottom dock) */}
      {profile && myIndex !== -1 && (
        <div className="fixed bottom-20 lg:bottom-5 inset-x-3 z-40 flex justify-center pointer-events-none">
          <div className="pointer-events-auto panel-float rounded-full px-4 sm:px-5 py-2 border-brand/40 flex flex-wrap items-center justify-center gap-1.5 text-[11px] sm:text-xs shadow-2xl text-center">
            <span className="font-bold text-brand">Peringkat Kamu: #{myIndex + 1}</span>
            {userAbove ? (
              <span className="text-slate-300">
                • Kurang <strong className="text-white">{xpGap} XP</strong> salip{' '}
                {userAbove.username}
              </span>
            ) : (
              <span className="text-amber-300 font-semibold">• Kamu di puncak!</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

