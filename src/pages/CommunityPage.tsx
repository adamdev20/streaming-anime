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
} from '../services/userService';
import { supabase } from '../lib/supabase';
import { PosterImage } from '../components/PosterImage';

const PRESET_AVATARS = [
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Gojo',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Mikasa',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Luffy',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Frieren',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=SungJinWoo',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Rimuru',
];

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
          <Trophy className="w-6 h-6 text-[#f47521] shrink-0" />
          <div>
            <h1 className="text-lg sm:text-xl font-display font-bold text-white">
              Global Leaderboard
            </h1>
            <p className="text-xs text-slate-400">
              Tonton episode baru (+50 XP) untuk naik level & gelar
            </p>
          </div>
        </div>

        <div className="flex self-start sm:self-auto bg-white/5 p-1 rounded-full border border-white/10 text-xs">
          <button
            onClick={() => setMode('all')}
            className={`px-3.5 sm:px-4 py-1.5 rounded-full transition ${
              mode === 'all' ? 'bg-[#f47521] text-white font-semibold' : 'text-slate-300'
            }`}
          >
            All-Time Legends
          </button>
          <button
            onClick={() => setMode('weekly')}
            className={`px-3.5 sm:px-4 py-1.5 rounded-full transition ${
              mode === 'weekly' ? 'bg-[#f47521] text-white font-semibold' : 'text-slate-300'
            }`}
          >
            Weekly Top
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
                className={`liquid-glass rounded-[24px] sm:rounded-[26px] p-4 sm:p-5 flex flex-col items-center text-center relative ${podiumGlow}`}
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
                  className={`mt-1 text-[10px] px-2.5 py-0.5 rounded-full border ${tier.badgeClass}`}
                >
                  Lv.{user.level} • {tier.title}
                </span>
                <p className="mt-2.5 text-sm sm:text-base font-extrabold text-[#f47521]">
                  {displayXp.toLocaleString()} XP
                </p>
                <p className="text-[11px] text-slate-400">
                  {user.total_episodes_watched} Episode Ditonton
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Ranks #4 - #100 List */}
      <div className="liquid-glass rounded-[22px] sm:rounded-[24px] divide-y divide-white/10 overflow-hidden">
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
                <span className="w-6 sm:w-7 text-center font-bold text-xs text-slate-400 shrink-0">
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
                    className={`inline-block mt-0.5 text-[10px] px-2 py-0.5 rounded-full border ${tier.badgeClass}`}
                  >
                    Lv.{user.level} • {tier.title}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-xs sm:text-sm font-bold text-[#f47521]">
                  {displayXp.toLocaleString()} XP
                </p>
                <p className="text-[10px] sm:text-[11px] text-slate-400">
                  {user.total_episodes_watched} Eps
                </p>
              </div>
            </div>
          );
        })}

        {leaders.length === 0 && (
          <div className="p-8 text-center text-xs text-slate-400">
            Belum ada data peringkat. Login dan mulai tonton untuk menjadi #1!
          </div>
        )}
      </div>

      {/* Sticky User Rank Bar (positioned cleanly above mobile bottom dock) */}
      {profile && myIndex !== -1 && (
        <div className="fixed bottom-20 lg:bottom-5 inset-x-3 z-40 flex justify-center pointer-events-none">
          <div className="pointer-events-auto liquid-glass-heavy rounded-full px-4 sm:px-5 py-2 border-[#f47521]/40 flex flex-wrap items-center justify-center gap-1.5 text-[11px] sm:text-xs shadow-2xl text-center">
            <span className="font-bold text-[#f47521]">Peringkat Kamu: #{myIndex + 1}</span>
            {userAbove ? (
              <span className="text-slate-300">
                • Kurang <strong className="text-white">{xpGap} XP</strong> salip{' '}
                {userAbove.username}
              </span>
            ) : (
              <span className="text-amber-300 font-semibold">• Puncak Takhta!</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const ProfileAndWatchlistPage: React.FC<{
  initialSubTab: 'profile' | 'watchlist';
  profile: UserProfile | null;
  onProfileUpdated: (p: UserProfile) => void;
  onSelectAnime: (animeId: string) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}> = ({
  initialSubTab,
  profile,
  onProfileUpdated,
  onSelectAnime,
  onOpenAuth,
  onLogout,
}) => {
  const [usernameInput, setUsernameInput] = useState(profile?.username || '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [customLists, setCustomLists] = useState<CustomList[]>([]);

  useEffect(() => {
    if (profile) {
      setUsernameInput(profile.username);
      userService.getWatchlist(profile.id).then(setWatchlist);
      userService.getCustomLists(profile.id).then(setCustomLists);
    }
  }, [profile]);

  if (!profile) {
    return (
      <div className="pt-28 sm:pt-32 px-4 max-w-md mx-auto text-center space-y-4">
        <div className="liquid-glass rounded-[28px] p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-bold text-white">Masuk ke Akunmu</h2>
          <p className="text-xs text-slate-400">
            Akses profil, foto avatar kustom, level XP, Watchlist, dan Koleksi List pribadi.
          </p>
          <button
            onClick={onOpenAuth}
            className="btn-sunset-glass px-6 py-2.5 rounded-full text-xs font-semibold text-white"
          >
            Login / Daftar Sekarang
          </button>
        </div>
      </div>
    );
  }

  const tier = getRankTier(profile.level);
  const progress = getLevelProgress(profile.xp, profile.level);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    setSaving(true);
    setSaveError(null);
    try {
      const url = await userService.uploadAvatar(profile.id, e.target.files[0]);
      onProfileUpdated({ ...profile, avatar_url: url });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectPreset = async (url: string) => {
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await userService.updateProfile(profile.id, { avatar_url: url });
      onProfileUpdated(updated);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await userService.updateProfile(profile.id, {
        username: usernameInput.trim(),
      });
      onProfileUpdated(updated);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteList = async (listId: string) => {
    await userService.deleteCustomList(listId);
    setCustomLists(customLists.filter((l) => l.id !== listId));
  };

  return (
    <div className="pt-20 sm:pt-24 pb-28 lg:pb-20 px-3 sm:px-4 max-w-5xl mx-auto space-y-6 sm:space-y-8">
      {saveError && (
        <div className="liquid-glass rounded-2xl p-4 border-red-500/40 text-xs sm:text-sm text-red-200">
          {saveError}
        </div>
      )}

      {/* Liquid Glass Profile Card */}
      {initialSubTab === 'profile' && (
        <div className="liquid-glass rounded-[28px] sm:rounded-[32px] p-5 sm:p-8 flex flex-col md:flex-row items-center gap-5 sm:gap-6">
          <div className="relative group shrink-0">
            <img
              src={profile.avatar_url}
              alt={profile.username}
              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover ${tier.ringClass}`}
            />
            <label
              title="Upload Foto Profil (Maks 2MB)"
              className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition"
            >
              <Camera className="w-6 h-6 text-white" />
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          <div className="flex-1 w-full space-y-3 text-center md:text-left">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <form
                onSubmit={handleSaveUsername}
                className="flex items-center gap-2 w-full sm:w-auto justify-center md:justify-start"
              >
                <input
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  className="w-full max-w-[200px] bg-white/5 border border-white/15 rounded-xl px-3.5 py-1.5 text-sm font-bold text-white outline-none focus:border-[#f47521]"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-sunset-glass px-4 py-1.5 rounded-xl text-xs font-semibold text-white shrink-0"
                >
                  Simpan
                </button>
              </form>

              <button
                onClick={async () => {
                  await supabase.auth.signOut();
                  onLogout();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/10 text-xs text-slate-300 hover:text-red-300 flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" /> Keluar
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 justify-center md:justify-start">
              <span className={`text-xs px-3 py-1 rounded-full border font-semibold ${tier.badgeClass}`}>
                Level {profile.level} • {tier.title}
              </span>
              <span className="text-xs text-slate-300">
                <strong>{profile.xp.toLocaleString()}</strong> /{' '}
                {progress.nextLevelMinXp.toLocaleString()} XP
              </span>
              <span className="text-xs text-slate-400">
                • {profile.total_episodes_watched} Eps • {profile.streak_days} Hari Streak
              </span>
            </div>

            {/* XP Progress Bar */}
            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#f47521] to-amber-400 rounded-full transition-all duration-500"
                style={{ width: `${progress.percent}%` }}
              />
            </div>

            {/* Preset Avatar Picker */}
            <div className="flex flex-wrap items-center gap-2 justify-center md:justify-start pt-1">
              <span className="text-[11px] text-slate-400">Avatar Preset:</span>
              {PRESET_AVATARS.map((preset) => (
                <button
                  key={preset}
                  onClick={() => handleSelectPreset(preset)}
                  className="w-8 h-8 rounded-full overflow-hidden border border-white/20 hover:scale-110 transition"
                >
                  <img src={preset} alt="Preset" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Watchlist Section */}
      <div className="space-y-3.5 sm:space-y-4">
        <h2 className="text-base sm:text-lg font-display font-bold text-white flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-[#f47521]" />
          <span>Watchlist Saya ({watchlist.length})</span>
        </h2>

        {watchlist.length === 0 ? (
          <div className="liquid-glass rounded-2xl p-6 text-xs text-slate-400">
            Watchlist masih kosong. Simpan judul favoritmu dari halaman detail!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {watchlist.map((item) => (
              <div
                key={item.id}
                onClick={() => onSelectAnime(item.anime_slug)}
                className="liquid-glass rounded-[20px] sm:rounded-[22px] overflow-hidden cursor-pointer hover:scale-[1.02] transition"
              >
                <PosterImage
                  src={item.poster_url}
                  lookupTitle={item.anime_title}
                  alt={item.anime_title}
                  className="w-full aspect-[3/4] object-cover"
                />
                <div className="p-2.5 sm:p-3">
                  <p className="text-xs font-semibold text-white line-clamp-2">
                    {item.anime_title}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Custom Lists Section */}
      <div className="space-y-3.5 sm:space-y-4">
        <h2 className="text-base sm:text-lg font-display font-bold text-white flex items-center gap-2">
          <FolderHeart className="w-5 h-5 text-[#f47521]" />
          <span>Koleksi List ({customLists.length})</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {customLists.map((list) => (
            <div key={list.id} className="liquid-glass rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white truncate">{list.title}</h3>
                <button
                  onClick={() => handleDeleteList(list.id)}
                  className="text-slate-400 hover:text-red-400 p-1"
                  aria-label="Hapus list"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {(list.custom_list_items || []).map((item) => (
                  <PosterImage
                    key={item.id}
                    onClick={() => onSelectAnime(item.anime_slug)}
                    src={item.poster_url}
                    lookupTitle={item.anime_title}
                    alt={item.anime_title}
                    title={item.anime_title}
                    className="w-16 h-24 rounded-xl object-cover shrink-0 cursor-pointer border border-white/15"
                  />
                ))}
                {(list.custom_list_items || []).length === 0 && (
                  <p className="text-xs text-slate-400">List ini belum berisi judul.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
