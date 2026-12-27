import { Link, useNavigate } from '@tanstack/react-router';
import type React from 'react';
import { useEffect, useState } from 'react';
import { PosterImage } from '@/components/anime/PosterImage';
import {
  Bookmark,
  Check,
  FolderHeart,
  LogOut,
  Trash2,
  Trophy,
  UserRound,
} from '@/components/common/icons';
import { Avatar } from '@/components/layout/Navbar';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAuthDialog } from '@/features/auth/useAuthDialog';
import { getApiErrorMessage } from '@/lib/api';
import {
  useCustomLists,
  useDeleteCustomList,
  useUpdateProfile,
  useWatchlist,
} from '@/lib/user-queries';
import { AVATAR_PRESETS, getLevelProgress, getRankTier, resolveAvatarSrc } from '@/lib/user-types';

/**
 * Halaman gabungan profil + Daftar Saya. `initialSubTab` menentukan bagian
 * mana yang tampil lebih dulu (/profile vs /watchlist) tanpa memuat ulang rute.
 */
export const ProfileAndWatchlistPage: React.FC<{
  initialSubTab: 'profile' | 'watchlist';
}> = ({ initialSubTab }) => {
  const navigate = useNavigate();
  const { profile, logout, isReady } = useAuth();
  const { openAuth } = useAuthDialog();
  const [subTab, setSubTab] = useState<'profile' | 'watchlist'>(initialSubTab);
  const [usernameInput, setUsernameInput] = useState(profile?.username || '');
  const [avatarInput, setAvatarInput] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const updateProfile = useUpdateProfile();
  const watchlistQuery = useWatchlist(Boolean(profile));
  const listsQuery = useCustomLists(Boolean(profile));
  const deleteList = useDeleteCustomList();

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (profile) setUsernameInput(profile.username);
  }, [profile]);

  if (!isReady) {
    return (
      <div className="flex justify-center pt-28 text-muted">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-md px-4 pb-24 pt-28 text-center sm:pt-32">
        <div className="space-y-4 rounded-lg border border-hairline bg-surface p-6 sm:p-8">
          <h2 className="text-lg font-bold text-content">Masuk ke Akunmu</h2>
          <p className="text-xs text-muted">
            Akses profil, avatar, level XP, Daftar Saya, dan Koleksi pribadi.
          </p>
          <button
            type="button"
            onClick={() => openAuth('Masuk untuk membuka profil dan Daftar Saya')}
            className="btn btn-primary h-10 px-5 text-xs"
          >
            Masuk / Daftar Sekarang
          </button>
        </div>
      </div>
    );
  }

  const tier = getRankTier(profile.level);
  const progress = getLevelProgress(profile.xp, profile.level);
  const watchlist = watchlistQuery.data ?? [];
  const customLists = listsQuery.data ?? [];

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    setSaveError(null);
    setSavedNote(null);
    try {
      await updateProfile.mutateAsync({ username: usernameInput.trim() });
      setSavedNote('Username disimpan.');
    } catch (err) {
      setSaveError(getApiErrorMessage(err));
    }
  };

  const handleSelectAvatar = async (avatarUrl: string) => {
    setSaveError(null);
    setSavedNote(null);
    try {
      await updateProfile.mutateAsync({ avatar_url: avatarUrl });
      setSavedNote('Avatar diperbarui.');
    } catch (err) {
      setSaveError(getApiErrorMessage(err));
    }
  };

  const handleSaveAvatarUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = avatarInput.trim();
    if (!url) return;
    if (!/^https:\/\//i.test(url)) {
      setSaveError('URL avatar harus diawali https://');
      return;
    }
    await handleSelectAvatar(url);
    setAvatarInput('');
  };

  const handleDeleteList = async (listId: string) => {
    setSaveError(null);
    try {
      await deleteList.mutateAsync(listId);
    } catch (err) {
      setSaveError(getApiErrorMessage(err));
    }
  };

  const handleLogout = async () => {
    await logout().catch(() => undefined);
    navigate({ to: '/$source', params: { source: 'anime' } });
  };

  const saving = updateProfile.isPending;
  const avatarChoices = AVATAR_PRESETS.map((name) => ({
    key: `preset:${name}`,
    src: resolveAvatarSrc(`preset:${name}`),
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-24 pt-20 sm:px-6 sm:pt-24 lg:px-10 lg:pb-16">
      {(saveError || savedNote) && (
        <div
          role={saveError ? 'alert' : 'status'}
          className={`rounded-lg border p-4 text-xs sm:text-sm ${
            saveError
              ? 'border-brand/40 bg-brand-soft text-content'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {saveError ?? savedNote}
        </div>
      )}

      <div className="mx-auto flex w-fit items-center gap-1 rounded-md border border-hairline bg-surface p-1 text-xs sm:mx-0">
        {(['profile', 'watchlist'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setSubTab(tab)}
            aria-pressed={subTab === tab}
            className={`flex items-center gap-1.5 rounded px-4 py-1.5 transition-colors ${
              subTab === tab ? 'bg-brand font-semibold text-white' : 'text-muted hover:text-content'
            }`}
          >
            {tab === 'profile' ? (
              <>
                <UserRound className="h-3.5 w-3.5" /> Profil
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" /> Daftar Saya
              </>
            )}
          </button>
        ))}
      </div>

      {subTab === 'profile' && (
        <div className="flex flex-col items-center gap-6 rounded-lg border border-hairline bg-surface p-5 sm:p-8 md:flex-row">
          <div className="shrink-0">
            <Avatar
              profile={profile}
              className={`h-24 w-24 rounded-full object-cover sm:h-28 sm:w-28 ${tier.ringClass}`}
            />
          </div>

          <div className="w-full flex-1 space-y-3 text-center md:text-left">
            <div className="flex flex-col items-center justify-between gap-2.5 sm:flex-row">
              <form
                onSubmit={handleSaveUsername}
                className="flex w-full items-center justify-center gap-2 sm:w-auto md:justify-start"
              >
                <input
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  maxLength={20}
                  aria-label="Username"
                  className="w-full max-w-[200px] rounded-md border border-hairline bg-surface-2 px-3.5 py-1.5 text-sm font-bold text-content focus:border-brand focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary shrink-0 px-4 py-1.5 text-xs"
                >
                  Simpan
                </button>
              </form>

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-md border border-hairline bg-surface-2 px-3.5 py-1.5 text-xs text-muted transition-colors hover:border-brand/40 hover:text-brand"
              >
                <LogOut className="h-3.5 w-3.5" /> Keluar
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
              <span
                className={`rounded-sm border px-3 py-1 text-xs font-semibold ${tier.badgeClass}`}
              >
                Level {profile.level} • {tier.title}
              </span>
              <span className="text-xs text-muted">
                <strong className="text-content">{profile.xp.toLocaleString()}</strong> /{' '}
                {progress.nextLevelMinXp.toLocaleString()} XP
              </span>
              <span className="text-xs text-muted">
                • {profile.total_episodes_watched} episode • {profile.streak_days} hari beruntun
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
              <div
                className="h-full rounded-full bg-brand transition-all duration-500"
                style={{ width: `${progress.percent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 md:justify-start">
              <span className="text-[11px] text-muted">Pilih avatar:</span>
              {avatarChoices.map((choice) => {
                const active = profile.avatar_url === choice.key;
                return (
                  <button
                    key={choice.key}
                    type="button"
                    onClick={() => handleSelectAvatar(choice.key)}
                    disabled={saving}
                    aria-label={`Avatar ${choice.key}`}
                    aria-pressed={active}
                    className={`relative h-8 w-8 overflow-hidden rounded-full border transition hover:scale-110 disabled:opacity-60 ${
                      active ? 'border-brand ring-2 ring-brand/50' : 'border-hairline'
                    }`}
                  >
                    <img src={choice.src} alt="" className="h-full w-full object-cover" />
                    {active && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <Check className="h-4 w-4 text-white" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSaveAvatarUrl} className="flex flex-wrap gap-2 pt-1">
              <input
                type="url"
                value={avatarInput}
                onChange={(e) => setAvatarInput(e.target.value)}
                placeholder="Atau tempel URL avatar https://..."
                aria-label="URL avatar"
                className="min-w-0 flex-1 rounded-md border border-hairline bg-surface-2 px-3 py-1.5 text-xs text-content placeholder:text-faint focus:border-brand focus:outline-none"
              />
              <button
                type="submit"
                disabled={saving || !avatarInput.trim()}
                className="btn btn-secondary px-3 py-1.5 text-xs"
              >
                Pakai
              </button>
            </form>
          </div>
        </div>
      )}

      {subTab === 'watchlist' && (
        <>
          <div className="space-y-3.5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-content sm:text-lg">
              <Bookmark className="h-5 w-5 text-brand" />
              <span>Daftar Saya ({watchlist.length})</span>
            </h2>

            {watchlistQuery.isPending ? (
              <div className="anime-grid">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="skeleton aspect-[3/4] w-full" />
                ))}
              </div>
            ) : watchlist.length === 0 ? (
              <div className="rounded-lg border border-hairline bg-surface p-6 text-xs text-muted">
                Daftar Saya masih kosong. Simpan judul favoritmu dari halaman detail!
              </div>
            ) : (
              <div className="anime-grid">
                {watchlist.map((item) => (
                  <div
                    key={item.id}
                    className="hover-lift overflow-hidden rounded-md border border-hairline bg-surface"
                  >
                    <Link
                      to="/$source/detail/$animeId"
                      params={{ source: item.source, animeId: item.anime_slug }}
                      className="block"
                    >
                      <PosterImage
                        src={item.poster_url ?? undefined}
                        alt={item.anime_title}
                        className="aspect-[3/4] w-full object-cover"
                      />
                      <div className="p-2.5 sm:p-3">
                        <p className="line-clamp-2 text-xs font-semibold text-content">
                          {item.anime_title}
                        </p>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3.5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-content sm:text-lg">
              <FolderHeart className="h-5 w-5 text-brand" />
              <span>Koleksi ({customLists.length})</span>
            </h2>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {customLists.map((list) => (
                <div
                  key={list.id}
                  className="space-y-3 rounded-lg border border-hairline bg-surface p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-bold text-content">{list.title}</h3>
                    <button
                      type="button"
                      onClick={() => handleDeleteList(list.id)}
                      disabled={deleteList.isPending}
                      className="p-1 text-muted transition-colors hover:text-brand disabled:opacity-50"
                      aria-label="Hapus koleksi"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                    {(list.items ?? []).map((item) => (
                      <Link
                        key={item.id}
                        to="/$source/detail/$animeId"
                        params={{ source: item.source, animeId: item.anime_slug }}
                        className="shrink-0"
                      >
                        <PosterImage
                          src={item.poster_url ?? undefined}
                          alt={item.anime_title}
                          title={item.anime_title}
                          className="h-24 w-16 rounded-md border border-hairline object-cover"
                        />
                      </Link>
                    ))}
                    {(list.items ?? []).length === 0 && (
                      <p className="text-xs text-muted">Koleksi ini belum berisi judul.</p>
                    )}
                  </div>
                </div>
              ))}
              {customLists.length === 0 && (
                <p className="text-xs text-muted">Belum ada koleksi. Buat dari halaman detail.</p>
              )}
            </div>
          </div>
        </>
      )}

      <div className="flex justify-center gap-2 pt-1">
        <Link to="/leaderboard" className="btn btn-secondary h-9 px-4 text-xs">
          <Trophy className="h-3.5 w-3.5" /> Lihat Peringkat
        </Link>
      </div>
    </div>
  );
};
