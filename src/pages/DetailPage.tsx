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
import { AnimeDetail, AnimeSource, animeApi } from '../services/animeApi';
import {
  CustomList,
  UserProfile,
  WatchHistoryItem,
  userService,
} from '../services/userService';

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
  const [inWatchlist, setInWatchlist] = useState(false);
  const [historyItem, setHistoryItem] = useState<WatchHistoryItem | null>(null);
  const [watchedSlugs, setWatchedSlugs] = useState<string[]>([]);

  // Episode explorer controls
  const [epFilter, setEpFilter] = useState('');
  const [ascending, setAscending] = useState(false);

  // Crunchylist modal
  const [showListModal, setShowListModal] = useState(false);
  const [customLists, setCustomLists] = useState<CustomList[]>([]);
  const [newListTitle, setNewListTitle] = useState('');
  const [listFeedback, setListFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    animeApi.getAnimeDetail(animeId, source).then((data) => {
      if (!active) return;
      setDetail(data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [animeId, source]);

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
    const added = await userService.toggleWatchlist(profile.id, {
      animeId,
      title: detail.title,
      poster: detail.poster,
    });
    setInWatchlist(added);
  };

  const openCrunchylistModal = async () => {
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

  if (loading || !detail) {
    return (
      <div className="pt-28 px-4 max-w-5xl mx-auto">
        <div className="liquid-glass rounded-[32px] h-96 animate-pulse" />
      </div>
    );
  }

  // First episode is usually the last item in Otakudesu descending list
  const firstEpisode =
    detail.episodeList.length > 0
      ? detail.episodeList[detail.episodeList.length - 1]
      : null;

  const smartResumeEpisode = historyItem
    ? { episodeId: historyItem.episode_slug, label: `Lanjut ${historyItem.episode_number}` }
    : firstEpisode
    ? { episodeId: firstEpisode.episodeId, label: 'Tonton Episode 1' }
    : null;

  return (
    <div className="pt-24 pb-24 px-4 max-w-5xl mx-auto relative">
      {/* Ambient Poster Glow */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[480px] opacity-25 blur-[120px] z-0"
        style={{
          backgroundImage: `url(${detail.poster})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />

      <button
        onClick={onBack}
        className="relative z-10 mb-5 inline-flex items-center gap-2 px-4 py-2 rounded-full liquid-glass text-xs font-semibold text-slate-200 hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>

      {/* Main Anime Hub Card */}
      <div className="relative z-10 liquid-glass rounded-[32px] p-6 md:p-8 flex flex-col md:flex-row gap-6 md:gap-8">
        <img
          src={detail.poster}
          alt={detail.title}
          className="w-48 md:w-60 mx-auto md:mx-0 aspect-[3/4] rounded-[24px] object-cover border border-white/20 shadow-2xl shrink-0"
        />

        <div className="flex-1 space-y-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-display font-extrabold text-white">
              {detail.title}
            </h1>
            {detail.japanese && (
              <p className="text-xs text-slate-400 mt-1">{detail.japanese}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {detail.score && (
              <span className="px-3 py-1 rounded-full bg-[#f47521]/20 border border-[#f47521]/40 text-[#f47521] font-bold flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#f47521]" /> {detail.score}
              </span>
            )}
            {detail.status && (
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10 text-slate-200">
                {detail.status}
              </span>
            )}
            {detail.studios && (
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10 text-slate-200">
                {detail.studios}
              </span>
            )}
            {detail.aired && (
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10 text-slate-200">
                {detail.aired}
              </span>
            )}
          </div>

          {/* Genre Pills */}
          <div className="flex flex-wrap gap-1.5">
            {detail.genres.map((g) => (
              <span
                key={g.genreId}
                className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-300"
              >
                {g.title}
              </span>
            ))}
          </div>

          <p className="text-xs md:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
            {detail.synopsis}
          </p>

          {/* Action Buttons: Smart Resume + Watchlist + Crunchylist */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            {smartResumeEpisode && (
              <button
                onClick={() =>
                  onPlayEpisode(
                    smartResumeEpisode.episodeId,
                    detail.title,
                    detail.poster
                  )
                }
                className="btn-sunset-glass px-6 py-3 rounded-full text-sm font-bold text-white flex items-center gap-2"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{smartResumeEpisode.label}</span>
              </button>
            )}

            <button
              onClick={handleToggleWatchlist}
              className="px-4 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 transition"
            >
              {inWatchlist ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Tersimpan</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" />
                  <span>Watchlist</span>
                </>
              )}
            </button>

            <button
              onClick={openCrunchylistModal}
              className="px-4 py-3 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition"
            >
              <FolderPlus className="w-4 h-4 text-[#f47521]" />
              <span>+ Crunchylist</span>
            </button>
          </div>
        </div>
      </div>

      {/* Episode Explorer */}
      <div className="relative z-10 mt-8 liquid-glass rounded-[28px] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="text-base font-display font-bold text-white">
            Daftar Episode ({detail.episodeList.length})
          </h2>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={epFilter}
                onChange={(e) => setEpFilter(e.target.value)}
                placeholder="Cari episode..."
                className="bg-white/5 border border-white/15 rounded-full pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-400 outline-none focus:border-[#f47521] w-36 sm:w-48"
              />
            </div>

            <button
              onClick={() => setAscending(!ascending)}
              className="px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 text-xs text-slate-200 flex items-center gap-1"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{ascending ? 'Ep 1 → Akhir' : 'Terbaru'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
          {sortedEpisodes.map((ep) => {
            const isWatched = watchedSlugs.includes(ep.episodeId);
            return (
              <button
                key={ep.episodeId}
                onClick={() => onPlayEpisode(ep.episodeId, detail.title, detail.poster)}
                className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                  isWatched
                    ? 'bg-white/[0.03] border-emerald-500/30 text-slate-300'
                    : 'bg-white/5 hover:bg-white/15 border-white/10 text-white'
                }`}
              >
                <span className="text-xs font-medium truncate">{ep.title}</span>
                {isWatched ? (
                  <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Watched
                  </span>
                ) : (
                  <Play className="w-3.5 h-3.5 text-[#f47521] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Crunchylist Modal */}
      {showListModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="liquid-glass-heavy rounded-[28px] p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Simpan ke Crunchylist</h3>
              <button
                onClick={() => setShowListModal(false)}
                className="text-xs text-slate-400 hover:text-white"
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
                  <Plus className="w-4 h-4 text-[#f47521]" />
                </button>
              ))}
              {customLists.length === 0 && (
                <p className="text-xs text-slate-400">Belum ada Crunchylist. Buat baru di bawah:</p>
              )}
            </div>

            <form onSubmit={handleCreateAndAddList} className="flex gap-2 pt-2">
              <input
                type="text"
                placeholder="Nama list baru (misal: Isekai Terbaik)"
                value={newListTitle}
                onChange={(e) => setNewListTitle(e.target.value)}
                className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#f47521]"
              />
              <button
                type="submit"
                className="btn-sunset-glass px-4 py-2 rounded-xl text-xs font-semibold text-white"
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
