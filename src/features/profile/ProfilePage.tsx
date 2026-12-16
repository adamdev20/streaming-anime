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

const PRESET_AVATARS = [
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Gojo',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Mikasa',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Luffy',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Frieren',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=SungJinWoo',
  'https://api.dicebear.com/9.x/adventurer/svg?seed=Rimuru',
];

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
        <div className="panel rounded-[28px] p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-bold text-white">Masuk ke Akunmu</h2>
          <p className="text-xs text-muted">
            Akses profil, foto avatar kustom, level XP, Daftar Saya, dan Koleksi pribadi.
          </p>
          <button
            onClick={onOpenAuth}
            className="btn-primary px-6 py-2.5 rounded-full text-xs font-semibold text-white"
          >
            Masuk / Daftar Sekarang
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
        <div className="panel rounded-2xl p-4 border-red-500/40 text-xs sm:text-sm text-red-200">
          {saveError}
        </div>
      )}

      {/* Liquid Glass Profile Card */}
      {initialSubTab === 'profile' && (
        <div className="panel rounded-[28px] sm:rounded-[32px] p-5 sm:p-8 flex flex-col md:flex-row items-center gap-5 sm:gap-6">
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
                  className="w-full max-w-[200px] bg-white/5 border border-white/15 rounded-xl px-3.5 py-1.5 text-sm font-bold text-white outline-none focus:border-brand"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold text-white shrink-0"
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
              <span className="text-xs text-muted">
                • {profile.total_episodes_watched} episode • {profile.streak_days} hari beruntun
              </span>
            </div>

            {/* XP Progress Bar */}
            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#ff6b4a] to-amber-400 rounded-full transition-all duration-500"
                style={{ width: `${progress.percent}%` }}
              />
            </div>

            {/* Preset Avatar Picker */}
            <div className="flex flex-wrap items-center gap-2 justify-center md:justify-start pt-1">
              <span className="text-[11px] text-muted">Pilih avatar:</span>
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
          <Bookmark className="w-5 h-5 text-brand" />
          <span>Daftar Saya ({watchlist.length})</span>
        </h2>

        {watchlist.length === 0 ? (
          <div className="panel rounded-2xl p-6 text-xs text-muted">
            Daftar Saya masih kosong. Simpan judul favoritmu dari halaman detail!
          </div>
        ) : (
          <div className="anime-grid">
            {watchlist.map((item) => (
              <div
                key={item.id}
                onClick={() => onSelectAnime(item.anime_slug)}
                className="panel rounded-[20px] sm:rounded-[22px] overflow-hidden cursor-pointer hover:scale-[1.02] transition"
              >
                <PosterImage
                  src={item.poster_url}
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
          <FolderHeart className="w-5 h-5 text-brand" />
          <span>Koleksi ({customLists.length})</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {customLists.map((list) => (
            <div key={list.id} className="panel rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white truncate">{list.title}</h3>
                <button
                  onClick={() => handleDeleteList(list.id)}
                  className="text-muted hover:text-red-400 p-1"
                  aria-label="Hapus koleksi"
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
                    alt={item.anime_title}
                    title={item.anime_title}
                    className="w-16 h-24 rounded-xl object-cover shrink-0 cursor-pointer border border-white/15"
                  />
                ))}
                {(list.custom_list_items || []).length === 0 && (
                  <p className="text-xs text-muted">Koleksi ini belum berisi judul.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
