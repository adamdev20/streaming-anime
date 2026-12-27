import { useNavigate } from '@tanstack/react-router';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import type { AnimeSource } from '@/app/source';
import { PosterImage } from '@/components/anime/PosterImage';
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  Check,
  FolderPlus,
  Play,
  Plus,
  Search,
  Star,
} from '@/components/common/icons';
import { StaleBadge } from '@/components/common/StaleBadge';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAuthDialog } from '@/features/auth/useAuthDialog';
import { getApiErrorMessage } from '@/lib/api';
import { useDetail } from '@/lib/catalog-queries';
import { useScrollLock } from '@/lib/use-scroll-lock';
import {
  useAddToCustomList,
  useClaimedEpisodes,
  useCreateCustomList,
  useCustomLists,
  useHistoryForAnime,
  useToggleWatchlist,
  useWatchlistStatus,
} from '@/lib/user-queries';
import { getFriendlyErrorMessage } from '@/services/animeApi';
import {
  getLocalHistoryForAnime,
  type LocalWatchEntry,
  subscribeLocalHistory,
} from '@/services/localHistory';
import { toStatus } from '@/utils/locale';

interface DetailPageProps {
  animeId: string;
  source: AnimeSource;
}

export const DetailPage: React.FC<DetailPageProps> = ({ animeId, source }) => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { openAuth } = useAuthDialog();
  const detailQuery = useDetail(source, animeId);
  const detail = detailQuery.data ?? null;
  const [expandSynopsis, setExpandSynopsis] = useState(false);
  const [epFilter, setEpFilter] = useState('');
  const [ascending, setAscending] = useState(false);
  const [localHistory, setLocalHistory] = useState<LocalWatchEntry | null>(() =>
    getLocalHistoryForAnime(source, animeId)
  );

  useEffect(
    () => subscribeLocalHistory(() => setLocalHistory(getLocalHistoryForAnime(source, animeId))),
    [source, animeId]
  );

  const hasProfile = Boolean(profile);
  const watchlistStatus = useWatchlistStatus(animeId, hasProfile);
  const historyQuery = useHistoryForAnime(animeId, hasProfile);
  const claimedQuery = useClaimedEpisodes(animeId, hasProfile);
  const toggleWatchlist = useToggleWatchlist();

  const [showListModal, setShowListModal] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [listFeedback, setListFeedback] = useState<string | null>(null);
  const listsQuery = useCustomLists(hasProfile && showListModal);
  const createList = useCreateCustomList();
  const addToList = useAddToCustomList();
  useScrollLock(showListModal);
  const watchedSet = useMemo(() => new Set(claimedQuery.data ?? []), [claimedQuery.data]);

  const sortedEpisodes = useMemo(() => {
    if (!detail) return [];
    let list = [...detail.episodeList];
    if (ascending) list.reverse();
    if (epFilter.trim()) {
      const q = epFilter.toLowerCase();
      list = list.filter((ep) => ep.title.toLowerCase().includes(q));
    }
    return list;
  }, [detail, ascending, epFilter]);

  const openPlayer = (episodeId: string) => {
    if (!detail) return;
    navigate({
      to: '/$source/watch/$episodeId',
      params: { source, episodeId },
      search: { animeTitle: detail.title, posterUrl: detail.poster },
    });
  };

  const handleToggleWatchlist = () => {
    if (!detail) return;
    if (!profile) {
      openAuth('Masuk untuk menyimpan judul ke Daftar Saya');
      return;
    }
    toggleWatchlist.mutate({ animeId, source, title: detail.title, poster: detail.poster });
  };

  const handleCreateAndAddList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !newListTitle.trim()) return;
    try {
      const created = await createList.mutateAsync({ title: newListTitle.trim() });
      await addToList.mutateAsync({
        listId: created.id,
        item: { animeId, source, title: detail.title, poster: detail.poster },
      });
      setNewListTitle('');
      setListFeedback(`Ditambahkan ke "${created.title}"`);
    } catch (err) {
      setListFeedback(getApiErrorMessage(err));
    }
  };

  const handleAddToExistingList = async (listId: string, listTitle: string) => {
    if (!detail) return;
    try {
      await addToList.mutateAsync({
        listId,
        item: { animeId, source, title: detail.title, poster: detail.poster },
      });
      setListFeedback(`Ditambahkan ke "${listTitle}"`);
    } catch (err) {
      setListFeedback(getApiErrorMessage(err));
    }
  };

  if (detailQuery.error) {
    return (
      <div className="mx-auto max-w-md px-4 pb-24 pt-28 text-center">
        <div className="rounded-lg border border-hairline bg-surface p-6">
          <h2 className="text-lg font-bold text-content">Gagal memuat detail</h2>
          <p className="mt-2 text-sm text-muted">
            {getFriendlyErrorMessage(detailQuery.error) ||
              'Cek koneksi internetmu, lalu coba lagi.'}
          </p>
          <div className="mt-4 flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => detailQuery.refetch()}
              className="btn btn-primary h-10 px-4 text-sm"
            >
              Coba lagi
            </button>
            <button
              type="button"
              onClick={() => navigate({ to: '/$source', params: { source } })}
              className="btn btn-secondary h-10 px-4 text-sm"
            >
              Kembali
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (detailQuery.isPending || !detail) {
    return (
      <div className="mx-auto max-w-[1500px] px-4 pb-24 pt-24 sm:px-6 lg:px-10">
        <div className="skeleton mb-6 h-64 w-full rounded-lg sm:h-80" />
        <div className="space-y-4">
          <div className="skeleton h-8 w-2/3 max-w-md" />
          <div className="skeleton h-3 w-1/2 max-w-sm" />
          <div className="skeleton h-11 w-44" />
          <div className="grid grid-cols-1 gap-2 pt-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="skeleton h-12 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const firstEpisode =
    detail.episodeList.length > 0 ? detail.episodeList[detail.episodeList.length - 1] : null;

  const resumeEpisode = localHistory
    ? {
        episodeId: localHistory.episodeId,
        label: `Lanjut ${localHistory.episodeNumber || localHistory.episodeTitle || 'Episode terakhir'}`,
      }
    : historyQuery.data
      ? {
          episodeId: historyQuery.data.episode_slug,
          label: `Lanjut ${historyQuery.data.episode_number}`,
        }
      : firstEpisode
        ? { episodeId: firstEpisode.episodeId, label: 'Tonton Episode 1' }
        : null;

  const isLongSynopsis = detail.synopsis.length > 260;
  const displayedSynopsis =
    isLongSynopsis && !expandSynopsis
      ? `${detail.synopsis.slice(0, 260).trim()}...`
      : detail.synopsis;

  return (
    <div className="pb-24 lg:pb-16">
      {/* ===== Masthead: backdrop + poster ===== */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <PosterImage
            src={detail.poster}
            alt=""
            aria-hidden="true"
            className="h-full w-full scale-110 object-cover object-top opacity-40 blur-2xl"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-page via-page/85 to-page/40" />
        </div>

        <div className="relative mx-auto max-w-[1500px] px-4 pb-8 pt-24 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => navigate({ to: '/$source', params: { source } })}
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-content"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali
          </button>

          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-8">
            <PosterImage
              src={detail.poster}
              alt={detail.title}
              loading="eager"
              fetchPriority="high"
              className="framed mx-auto aspect-[2/3] w-36 shrink-0 rounded-sm object-cover sm:mx-1.5 sm:w-44 md:w-56"
            />

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <h1 className="font-display text-2xl font-extrabold leading-tight text-content sm:text-4xl">
                {detail.title}
              </h1>
              {detail.japanese && <p className="mt-1 text-xs text-muted">{detail.japanese}</p>}
              <div className="mt-2 flex justify-center sm:justify-start">
                <StaleBadge meta={detail.meta} />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[13px] text-muted sm:justify-start">
                {detail.score && (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                    <Star className="h-3.5 w-3.5 fill-current" /> {detail.score}
                  </span>
                )}
                {detail.status && <span>{toStatus(detail.status)}</span>}
                {detail.episodes && <span>· {detail.episodes} episode</span>}
                {detail.aired && <span>· {detail.aired}</span>}
                {detail.studios && <span>· {detail.studios}</span>}
              </div>

              {detail.genres.length > 0 && (
                <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                  {detail.genres.map((g) => (
                    <span
                      key={g.genreId || g.title}
                      className="rounded-md border border-hairline bg-surface-2 px-2.5 py-0.5 text-[11px] text-muted"
                    >
                      {g.title}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 max-w-2xl text-sm leading-relaxed text-content/80">
                <p className="whitespace-pre-line">{displayedSynopsis}</p>
                {isLongSynopsis && (
                  <button
                    type="button"
                    onClick={() => setExpandSynopsis(!expandSynopsis)}
                    className="mt-1 text-xs font-semibold text-brand hover:text-brand-hover"
                  >
                    {expandSynopsis ? 'Sembunyikan' : 'Baca selengkapnya'}
                  </button>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                {resumeEpisode && (
                  <button
                    type="button"
                    onClick={() => openPlayer(resumeEpisode.episodeId)}
                    className="btn btn-primary h-11 px-5 text-sm"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span className="truncate">{resumeEpisode.label}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleWatchlist}
                  disabled={toggleWatchlist.isPending}
                  className="btn btn-secondary h-11 px-4 text-sm"
                >
                  {watchlistStatus.data ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-400" />
                      <span>Tersimpan</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-4 w-4" />
                      <span>Simpan</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!profile) {
                      openAuth('Masuk untuk menyimpan judul ke Koleksi');
                      return;
                    }
                    setShowListModal(true);
                  }}
                  className="btn btn-secondary h-11 px-4 text-sm"
                >
                  <FolderPlus className="h-4 w-4 text-brand" />
                  <span>Koleksi</span>
                </button>
              </div>

              {!profile && (
                <p className="mt-2 text-[11px] text-muted">
                  Masuk untuk menyimpan ke Daftar Saya, koleksi, dan klaim XP.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ===== Daftar episode ===== */}
      <section className="mx-auto mt-2 max-w-[1500px] px-4 sm:px-6 lg:px-10">
        <div className="rounded-lg border border-hairline bg-surface p-4 sm:p-6">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="text-sm font-bold text-content sm:text-base">
              Episode <span className="text-muted">({detail.episodeList.length})</span>
            </h2>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={epFilter}
                  onChange={(e) => setEpFilter(e.target.value)}
                  placeholder="Cari episode"
                  className="w-full rounded-md border border-hairline bg-surface-2 py-2 pl-8 pr-3 text-xs text-content placeholder:text-faint focus:border-brand focus:outline-none sm:w-52"
                />
              </div>
              <button
                type="button"
                onClick={() => setAscending(!ascending)}
                className="btn btn-secondary h-8 shrink-0 px-2.5 text-xs"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span>{ascending ? 'Ep 1 → Akhir' : 'Terbaru'}</span>
              </button>
            </div>
          </div>

          <div className="grid max-h-[min(60dvh,560px)] grid-cols-1 gap-2 overflow-y-auto pr-0.5 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {sortedEpisodes.map((ep) => {
              const isWatched = watchedSet.has(ep.episodeId);
              const isLastWatched = localHistory?.episodeId === ep.episodeId;
              return (
                <button
                  key={ep.episodeId}
                  type="button"
                  onClick={() => openPlayer(ep.episodeId)}
                  className={`episode-cell tap flex items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left transition-colors ${
                    isWatched || isLastWatched
                      ? 'border-emerald-500/20 bg-surface-2 text-muted'
                      : 'border-hairline bg-surface-2 text-content hover:border-hairline hover:bg-surface-3'
                  }`}
                >
                  <span className="truncate text-xs font-medium">{ep.title}</span>
                  {isLastWatched ? (
                    <span className="shrink-0 rounded-sm bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                      Terakhir
                    </span>
                  ) : isWatched ? (
                    <span className="shrink-0 rounded-sm bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Ditonton
                    </span>
                  ) : (
                    <Play className="h-3.5 w-3.5 shrink-0 text-faint" />
                  )}
                </button>
              );
            })}
            {sortedEpisodes.length === 0 && (
              <p className="col-span-full py-6 text-center text-xs text-muted">
                Tidak ada episode yang cocok.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ===== Modal koleksi ===== */}
      {showListModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="fade-enter w-full max-w-md space-y-4 rounded-lg border border-hairline bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-content">Simpan ke Koleksi</h3>
              <button
                type="button"
                onClick={() => setShowListModal(false)}
                className="text-xs text-muted hover:text-content"
              >
                Tutup
              </button>
            </div>

            {listFeedback && (
              <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">
                {listFeedback}
              </div>
            )}

            {listsQuery.isPending ? (
              <p className="text-xs text-muted">Memuat koleksi...</p>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {(listsQuery.data ?? []).map((list) => (
                  <button
                    key={list.id}
                    type="button"
                    onClick={() => handleAddToExistingList(list.id, list.title)}
                    className="flex w-full items-center justify-between rounded-md border border-hairline bg-surface-2 p-3 text-left transition-colors hover:bg-surface-3"
                  >
                    <span className="text-xs font-semibold text-content">{list.title}</span>
                    <Plus className="h-4 w-4 text-brand" />
                  </button>
                ))}
                {(listsQuery.data ?? []).length === 0 && (
                  <p className="text-xs text-muted">Belum ada koleksi. Buat baru di bawah:</p>
                )}
              </div>
            )}

            <form onSubmit={handleCreateAndAddList} className="flex gap-2 pt-1">
              <input
                type="text"
                placeholder="Nama koleksi baru"
                value={newListTitle}
                onChange={(e) => setNewListTitle(e.target.value)}
                maxLength={80}
                className="flex-1 rounded-md border border-hairline bg-surface-2 px-3 py-2 text-xs text-content placeholder:text-faint focus:border-brand focus:outline-none"
              />
              <button
                type="submit"
                disabled={createList.isPending || addToList.isPending}
                className="btn btn-primary px-4 py-2 text-xs"
              >
                Buat
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
