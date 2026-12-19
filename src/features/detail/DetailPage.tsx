import { toStatus } from '@/utils/locale';
import React, { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import { AnimeDetail, AnimeSource, animeApi, getFriendlyErrorMessage, toProxyUrl } from '@/services/animeApi';
import { PosterImage } from '@/components/anime/PosterImage';
import { StaleBadge } from '@/components/common/StaleBadge';
import {
  CustomList,
  UserProfile,
  WatchHistoryItem,
  userService,
} from '@/services/userService';
import {
  getLocalHistoryForAnime,
  LocalWatchEntry,
  subscribeLocalHistory,
} from '@/services/localHistory';

interface DetailPageProps {
  animeId: string;
  source: AnimeSource;
  profile: UserProfile | null;
  onBack: () => void;
  onPlayEpisode: (episodeId: string, animeTitle: string, posterUrl: string) => void;
  onOpenAuth: () => void;
}

export const DetailPage: React.FC<DetailPageProps> = ({
  animeId,
  source,
  profile,
  onBack,
  onPlayEpisode,
  onOpenAuth,
}) => {
  const [detail, setDetail] = useState<AnimeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [historyItem, setHistoryItem] = useState<WatchHistoryItem | null>(null);
  const [localHistory, setLocalHistory] = useState<LocalWatchEntry | null>(null);
  const [watchedSlugs, setWatchedSlugs] = useState<string[]>([]);
  const [expandSynopsis, setExpandSynopsis] = useState(false);

  // Episode explorer controls
  const [epFilter, setEpFilter] = useState('');
  const [ascending, setAscending] = useState(false);

  // Custom List modal
  const [showListModal, setShowListModal] = useState(false);
  const [customLists, setCustomLists] = useState<CustomList[]>([]);
  const [newListTitle, setNewListTitle] = useState('');
  const [listFeedback, setListFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    setErrorMessage(null);
    setExpandSynopsis(false);
    animeApi.getAnimeDetail(animeId, source).then((data) => {
      if (!active) return;
      setDetail(data);
      setLoading(false);
    }).catch((err: unknown) => {
      if (!active) return;
      setErrorMessage(getFriendlyErrorMessage(err));
      setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [animeId, source, retry]);

  useEffect(() => {
    const refreshLocal = () => setLocalHistory(getLocalHistoryForAnime(source, animeId));
    refreshLocal();
    return subscribeLocalHistory(refreshLocal);
  }, [source, animeId]);

  useEffect(() => {
    if (!profile) {
      setInWatchlist(false);
      setHistoryItem(null);
      setWatchedSlugs([]);
      return;
    }
    userService.isInWatchlist(profile.id, animeId).then(setInWatchlist);
    userService.getHistoryForAnime(profile.id, animeId).then(setHistoryItem);
    userService.getClaimedEpisodesForAnime(profile.id, animeId).then(setWatchedSlugs);
  }, [profile, animeId]);

  const watchedSet = useMemo(() => new Set(watchedSlugs), [watchedSlugs]);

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

  const handleToggleWatchlist = async () => {
    if (!profile) return onOpenAuth();
    if (!detail) return;
    try {
      const added = await userService.toggleWatchlist(profile.id, {
        animeId,
        title: detail.title,
        poster: detail.poster,
      });
      setInWatchlist(added);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Gagal menyimpan ke Daftar Saya.');
    }
  };

  const openCustomListModal = async () => {
    if (!profile) return onOpenAuth();
    const lists = await userService.getCustomLists(profile.id);
    setCustomLists(lists);
    setListFeedback(null);
    setShowListModal(true);
  };

  const handleCreateAndAddList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !detail || !newListTitle.trim()) return;
    const created = await userService.createCustomList(profile.id, newListTitle.trim());
    await userService.addAnimeToCustomList(created.id, {
      animeId,
      title: detail.title,
      poster: detail.poster,
    });
    setNewListTitle('');
    const updated = await userService.getCustomLists(profile.id);
    setCustomLists(updated);
    setListFeedback(`Ditambahkan ke "${created.title}"`);
  };

  const handleAddToExistingList = async (list: CustomList) => {
    if (!detail) return;
    await userService.addAnimeToCustomList(list.id, {
      animeId,
      title: detail.title,
      poster: detail.poster,
    });
    setListFeedback(`Ditambahkan ke "${list.title}"`);
  };

  if (failed) {
    return (
      <div className="pt-28 pb-28 px-4 max-w-md mx-auto text-center">
        <div className="panel p-6 space-y-4">
          <h2 className="text-lg font-extrabold">Gagal memuat detail</h2>
          <p className="text-sm text-muted">
            {errorMessage || 'Cek koneksi internetmu, lalu coba lagi.'}
          </p>
          <div className="flex justify-center gap-3">
            <button onClick={() => setRetry(retry + 1)} className="btn-primary h-11 px-5">Coba lagi</button>
            <button onClick={onBack} className="btn-secondary h-11 px-5">Kembali</button>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !detail) {
    return (
      <div className="pt-22 sm:pt-24 pb-28 px-3 sm:px-4 max-w-5xl mx-auto space-y-6">
        <div className="panel rounded-[28px] sm:rounded-[32px] p-5 sm:p-7 md:p-8 flex flex-col md:flex-row gap-5 sm:gap-7 animate-pulse">
          <div className="w-40 sm:w-48 md:w-60 mx-auto md:mx-0 aspect-[3/4] rounded-[20px] sm:rounded-[24px] bg-white/10 shrink-0" />
          <div className="flex-1 space-y-4">
            <div className="h-7 w-3/4 rounded-lg bg-white/10" />
            <div className="h-3 w-1/2 rounded-full bg-white/5" />
            <div className="flex gap-2">
              <div className="h-6 w-20 rounded-full bg-white/10" />
              <div className="h-6 w-24 rounded-full bg-white/5" />
            </div>
            <div className="space-y-2 pt-2">
              <div className="h-3 w-full rounded-full bg-white/5" />
              <div className="h-3 w-11/12 rounded-full bg-white/5" />
              <div className="h-3 w-4/5 rounded-full bg-white/5" />
            </div>
            <div className="h-11 w-44 rounded-full bg-white/10" />
          </div>
        </div>
        <div className="panel rounded-[24px] p-5 animate-pulse space-y-3">
          <div className="h-4 w-40 rounded-full bg-white/10" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-11 rounded-xl bg-white/5" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const firstEpisode =
    detail.episodeList.length > 0
      ? detail.episodeList[detail.episodeList.length - 1]
      : null;

  const smartResumeEpisode = localHistory
    ? {
        episodeId: localHistory.episodeId,
        label: `Lanjut ${
          localHistory.episodeNumber || localHistory.episodeTitle || 'Episode terakhir'
        }`,
      }
    : historyItem
      ? { episodeId: historyItem.episode_slug, label: `Lanjut ${historyItem.episode_number}` }
      : firstEpisode
        ? { episodeId: firstEpisode.episodeId, label: 'Tonton Episode 1' }
        : null;

  const isLongSynopsis = detail.synopsis.length > 260;
  const displayedSynopsis =
    isLongSynopsis && !expandSynopsis
      ? `${detail.synopsis.slice(0, 260).trim()}...`
      : detail.synopsis;

  return (
    <div className="pt-20 sm:pt-24 pb-28 lg:pb-20 px-3 sm:px-4 max-w-5xl mx-auto relative">
      {/* Ambient Poster Glow */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[440px] sm:h-[480px] opacity-25 blur-[120px] z-0"
        style={{
          backgroundImage: `url(${toProxyUrl(detail.poster)})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />

      <button
        onClick={onBack}
        className="relative z-10 mb-4 inline-flex items-center gap-2 px-4 py-2 rounded-full panel text-xs font-semibold text-slate-200 hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>

      {/* Main Hub Card */}
      <div className="relative z-10 panel rounded-[28px] sm:rounded-[32px] p-5 sm:p-7 md:p-8 flex flex-col md:flex-row gap-5 sm:gap-7 md:gap-8">
        <PosterImage
          src={detail.poster}
          alt={detail.title}
          loading="eager"
          fetchPriority="high"
          className="w-40 sm:w-48 md:w-60 mx-auto md:mx-0 aspect-[3/4] rounded-[20px] sm:rounded-[24px] object-cover border border-white/20 shadow-2xl shrink-0"
        />

        <div className="flex-1 space-y-3.5 sm:space-y-4">
          <div className="text-center md:text-left">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-display font-extrabold text-white leading-tight">
              {detail.title}
            </h1>
            {detail.japanese && (
              <p className="text-xs text-muted mt-1">{detail.japanese}</p>
            )}
            <StaleBadge meta={detail.meta} className="mt-2" />
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
            {detail.score && (
              <span className="px-2.5 sm:px-3 py-1 rounded-full bg-brand/20 border border-brand/40 text-brand font-bold flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#F47521]" /> {detail.score}
              </span>
            )}
            {detail.status && (
              <span className="px-2.5 sm:px-3 py-1 rounded-full bg-white/10 border border-white/10 text-slate-200">
                {toStatus(detail.status)}
              </span>
            )}
            {detail.studios && (
              <span className="px-2.5 sm:px-3 py-1 rounded-full bg-white/10 border border-white/10 text-slate-200">
                {detail.studios}
              </span>
            )}
            {detail.aired && (
              <span className="px-2.5 sm:px-3 py-1 rounded-full bg-white/10 border border-white/10 text-slate-200">
                {detail.aired}
              </span>
            )}
          </div>

          {/* Genre Pills */}
          {detail.genres.length > 0 && (
            <div className="flex flex-wrap justify-center md:justify-start gap-1.5">
              {detail.genres.map((g) => (
                <span
                  key={g.genreId || g.title}
                  className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-300"
                >
                  {g.title}
                </span>
              ))}
            </div>
          )}

          {/* Synopsis with mobile-friendly toggle */}
          <div className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
            <p>{displayedSynopsis}</p>
            {isLongSynopsis && (
              <button
                type="button"
                onClick={() => setExpandSynopsis(!expandSynopsis)}
                className="mt-1.5 text-xs font-semibold text-brand hover:underline"
              >
                {expandSynopsis ? 'Sembunyikan' : 'Baca selengkapnya'}
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="pt-1 flex flex-wrap items-center justify-center md:justify-start gap-2.5">
            {smartResumeEpisode && (
              <button
                onClick={() =>
                  onPlayEpisode(
                    smartResumeEpisode.episodeId,
                    detail.title,
                    detail.poster
                  )
                }
                className="btn-primary px-5 sm:px-6 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm font-bold  flex items-center gap-2 min-h-[42px]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{smartResumeEpisode.label}</span>
              </button>
            )}

            <button
              onClick={handleToggleWatchlist}
              className="px-4 py-2.5 sm:py-3 btn-secondary text-xs font-semibold text-white flex items-center gap-1.5 transition min-h-[42px]"
            >
              {inWatchlist ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Tersimpan</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" />
                  <span>Simpan</span>
                </>
              )}
            </button>

            <button
              onClick={openCustomListModal}
              className="px-4 py-2.5 sm:py-3 btn-secondary text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition min-h-[42px]"
            >
              <FolderPlus className="w-4 h-4 text-brand" />
              <span>+ Koleksi</span>
            </button>
          </div>
        </div>
      </div>

      {/* Episode Explorer */}
      <div className="relative z-10 mt-6 sm:mt-8 panel rounded-[24px] sm:rounded-[28px] p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-5">
          <h2 className="text-sm sm:text-base font-display font-bold text-white">
            Daftar Episode ({detail.episodeList.length})
          </h2>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-2.5" />
              <input
                type="text"
                value={epFilter}
                onChange={(e) => setEpFilter(e.target.value)}
                placeholder="Cari episode..."
                className="w-full sm:w-48 bg-white/5 border border-white/15 rounded-full pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-400 outline-none focus:border-brand"
              />
            </div>

            <button
              onClick={() => setAscending(!ascending)}
              className="shrink-0 px-3 py-1.5 btn-secondary text-xs text-slate-200 flex items-center gap-1"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{ascending ? 'Ep 1 → Akhir' : 'Terbaru'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5 max-h-[420px] overflow-y-auto pr-0.5">
          {sortedEpisodes.map((ep) => {
            const isWatched = watchedSet.has(ep.episodeId);
            const isLastWatched = localHistory?.episodeId === ep.episodeId;
            return (
              <button
                key={ep.episodeId}
                onClick={() => onPlayEpisode(ep.episodeId, detail.title, detail.poster)}
                className={`episode-cell p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                  isWatched || isLastWatched
                    ? 'bg-white/[0.03] border-emerald-500/30 text-slate-300'
                    : 'bg-white/5 hover:bg-white/15 border-white/10 text-white'
                }`}
              >
                <span className="text-xs font-medium truncate">{ep.title}</span>
                {isLastWatched ? (
                  <span className="shrink-0 text-[11px] px-2 py-0.5 rounded-full bg-brand/20 text-brand border border-brand/40">
                    Terakhir
                  </span>
                ) : isWatched ? (
                  <span className="shrink-0 text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Ditonton
                  </span>
                ) : (
                  <Play className="w-3.5 h-3.5 text-brand shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom List Modal */}
      {showListModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="panel-float rounded-[28px] p-5 sm:p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Simpan ke Koleksi</h3>
              <button
                onClick={() => setShowListModal(false)}
                className="text-xs text-muted hover:text-white"
              >
                Tutup
              </button>
            </div>

            {listFeedback && (
              <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-xs text-emerald-200">
                {listFeedback}
              </div>
            )}

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {customLists.map((list) => (
                <button
                  key={list.id}
                  onClick={() => handleAddToExistingList(list)}
                  className="w-full p-3 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-between text-left"
                >
                  <span className="text-xs font-semibold text-white">{list.title}</span>
                  <Plus className="w-4 h-4 text-brand" />
                </button>
              ))}
              {customLists.length === 0 && (
                <p className="text-xs text-muted">
                  Belum ada koleksi. Buat baru di bawah:
                </p>
              )}
            </div>

            <form onSubmit={handleCreateAndAddList} className="flex gap-2 pt-2">
              <input
                type="text"
                placeholder="Nama koleksi baru (misal: Favorit 2026)"
                value={newListTitle}
                onChange={(e) => setNewListTitle(e.target.value)}
                className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-brand"
              />
              <button
                type="submit"
                className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold "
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
