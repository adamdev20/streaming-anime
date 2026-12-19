import { buildPath, navigate } from '@/app/router';
import { toDay } from '@/utils/locale';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Play,
} from 'lucide-react';
import {
  AnimeSource,
  AnimeSummary,
  StreamMeta,
  animeApi,
  getFriendlyErrorMessage,
} from '@/services/animeApi';
import { UserProfile, WatchHistoryItem, userService } from '@/services/userService';
import {
  LocalWatchEntry,
  getLocalWatchHistory,
  subscribeLocalHistory,
} from '@/services/localHistory';
import { AnimeCard } from '@/components/anime/AnimeCard';
import { PosterImage } from '@/components/anime/PosterImage';
import { StaleBadge } from '@/components/common/StaleBadge';

interface HomePageProps {
  source: AnimeSource;
  profile: UserProfile | null;
  onSelectAnime: (animeId: string) => void;
  onPlayEpisode: (episodeId: string, animeTitle: string, posterUrl: string) => void;
  onOpenAuth: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  source,
  profile,
  onSelectAnime,
  onPlayEpisode,
  onOpenAuth,
}) => {
  const [ongoing, setOngoing] = useState<AnimeSummary[]>([]);
  const [completed, setCompleted] = useState<AnimeSummary[]>([]);
  const [history, setHistory] = useState<WatchHistoryItem[]>([]);
  const [localHistory, setLocalHistory] = useState<LocalWatchEntry[]>([]);
  const [meta, setMeta] = useState<StreamMeta | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookmarkedHero, setBookmarkedHero] = useState(false);

  const categoryLabel = source === 'donghua' ? 'Donghua' : 'Anime';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setMeta(null);
    // Kosongkan data lama agar poster katalog sebelumnya tidak ikut tampil.
    setOngoing([]);
    setCompleted([]);

    animeApi
      .getHome(source)
      .then((data) => {
        if (!active) return;
        setOngoing(data.ongoing);
        setCompleted(data.completed);
        setMeta(data.meta);
        setHeroIndex(0);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setOngoing([]);
        setCompleted([]);
        setError(
          getFriendlyErrorMessage(err) ||
            `Katalog ${categoryLabel} sedang gangguan. Coba ganti kategori di atas.`
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [source, categoryLabel]);

  useEffect(() => {
    if (!profile) {
      setHistory([]);
      return;
    }
    userService.getWatchHistory(profile.id).then(setHistory).catch(() => setHistory([]));
  }, [profile]);

  useEffect(() => {
    const refreshLocal = () => setLocalHistory(getLocalWatchHistory());
    refreshLocal();
    return subscribeLocalHistory(refreshLocal);
  }, []);

  const spotlightList = ongoing.slice(0, 5);
  const activeHero = spotlightList[heroIndex] || ongoing[0] || completed[0];

  const continueItems = useMemo(() => {
    const items: Array<{
      key: string;
      episodeId: string;
      animeTitle: string;
      posterUrl: string;
      episodeNumber: string;
    }> = [];
    const seen = new Set<string>();

    for (const entry of localHistory) {
      if (entry.source !== source || seen.has(entry.episodeId)) continue;
      seen.add(entry.episodeId);
      items.push({
        key: `local:${entry.episodeId}`,
        episodeId: entry.episodeId,
        animeTitle: entry.animeTitle,
        posterUrl: entry.posterUrl,
        episodeNumber: entry.episodeNumber || entry.episodeTitle || 'Episode terakhir',
      });
    }

    for (const item of history) {
      if (seen.has(item.episode_slug)) continue;
      seen.add(item.episode_slug);
      items.push({
        key: `server:${item.id}`,
        episodeId: item.episode_slug,
        animeTitle: item.anime_title,
        posterUrl: item.poster_url,
        episodeNumber: item.episode_number,
      });
    }

    return items.slice(0, 6);
  }, [localHistory, history, source]);

  useEffect(() => {
    if (!profile || !activeHero) {
      setBookmarkedHero(false);
      return;
    }
    userService.isInWatchlist(profile.id, activeHero.animeId).then(setBookmarkedHero);
  }, [profile, activeHero]);

  useEffect(() => {
    if (spotlightList.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % spotlightList.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [spotlightList.length]);

  const handleHeroBookmark = async () => {
    if (!profile) {
      onOpenAuth();
      return;
    }
    if (!activeHero) return;
    try {
      const added = await userService.toggleWatchlist(profile.id, {
        animeId: activeHero.animeId,
        title: activeHero.title,
        poster: activeHero.poster,
      });
      setBookmarkedHero(added);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Gagal menyimpan ke Daftar Saya.');
    }
  };

  return (
    <div className="pb-28 lg:pb-20 relative">
      {/* Error Banner */}
      {error && (
        <div className="relative z-10 pt-20 sm:pt-24 px-3 sm:px-4 max-w-7xl mx-auto">
          <div className="panel rounded-2xl p-4 border-red-500/40 flex items-center gap-3 text-xs sm:text-sm text-red-200">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Stale Cache Badge */}
      {meta?.stale && (
        <div className="relative z-10 pt-20 sm:pt-24 px-3 sm:px-4 max-w-7xl mx-auto">
          <StaleBadge meta={meta} />
        </div>
      )}

      {/* Hero Spotlight Carousel */}
      <section
        className={`relative z-10 ${
          error
            ? 'pt-5'
            : meta?.stale
              ? 'pt-4'
              : 'pt-20 sm:pt-24'
        } px-3 sm:px-4 max-w-7xl mx-auto`}
      >
        {loading ? (
          <div className="panel rounded-3xl p-5 sm:p-8 flex flex-col sm:flex-row items-center gap-5 sm:gap-8 animate-pulse">
            <div className="w-40 sm:w-52 lg:w-60 shrink-0 aspect-[3/4] rounded-2xl bg-white/10" />
            <div className="flex-1 w-full space-y-3">
              <div className="h-3 w-32 rounded-full bg-white/10" />
              <div className="h-7 w-4/5 rounded-lg bg-white/10" />
              <div className="h-3 w-2/3 rounded-full bg-white/5" />
              <div className="h-11 w-44 rounded-full bg-white/10" />
            </div>
          </div>
        ) : (
          activeHero && (
            <div className="relative overflow-hidden rounded-3xl bg-surface">
              <PosterImage src={activeHero.poster} alt="" className="absolute inset-0 w-full h-full object-cover blur-3xl scale-125 opacity-60" />
              <div className="absolute inset-0 bg-ink/60" />
              <div className="relative flex flex-col sm:flex-row-reverse sm:justify-between items-center gap-5 sm:gap-10 p-5 sm:p-8">
                <PosterImage src={activeHero.poster} alt={activeHero.title}
                  loading="eager" fetchPriority="high"
                  className="w-40 sm:w-52 lg:w-60 shrink-0 aspect-[3/4] rounded-2xl object-cover shadow-2xl" />
                <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
                <p className="text-sm font-bold text-brand">Pilihan {categoryLabel} untukmu</p>
                <h1 className="text-2xl sm:text-4xl font-display font-extrabold leading-tight line-clamp-3">{activeHero.title}</h1>
                <p className="text-sm text-slate-300">
                  {[activeHero.episodes && `Episode ${activeHero.episodes}`, toDay(activeHero.releaseDay), 'Sub Indo'].filter(Boolean).join(', ')}
                </p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                  <button onClick={() => onSelectAnime(activeHero.animeId)} className="btn-primary h-12 px-6 rounded-full font-extrabold flex items-center gap-2">
                    <Play className="w-4 h-4 fill-current" /> Tonton sekarang
                  </button>
                  <button onClick={handleHeroBookmark} className="h-12 px-5 btn-secondary font-bold flex items-center gap-2">
                    {bookmarkedHero ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                    {bookmarkedHero ? 'Tersimpan' : 'Simpan'}
                  </button>
                </div>
                {spotlightList.length > 1 && (
                  <div className="flex justify-center sm:justify-start">
                    {spotlightList.map((_, i) => (
                      <button key={i} onClick={() => setHeroIndex(i)} aria-label={`Tampilkan pilihan ${i + 1}`} className="py-3 pr-2">
                        <span className={`block h-1.5 rounded-full transition-all ${i === heroIndex ? 'w-8 bg-brand' : 'w-4 bg-white/30'}`} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              </div>
            </div>
          )
        )}
      </section>

      {/* Continue Watching Row (Horizontal snap scroll on mobile, 3-col grid on desktop) */}
      {continueItems.length > 0 && (
        <section className="relative z-10 mt-8 sm:mt-10 px-3 sm:px-4 max-w-7xl mx-auto">
          <h2 className="text-base sm:text-lg font-display font-bold text-white mb-3.5 sm:mb-4 flex items-center gap-2">
            <Play className="w-4 h-4 text-brand fill-[#F47521]" />
            <span>Lanjutkan Menonton</span>
          </h2>
          <div className="flex md:grid md:grid-cols-3 gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1">
            {continueItems.map((item) => (
              <div
                key={item.key}
                onClick={() =>
                  onPlayEpisode(item.episodeId, item.animeTitle, item.posterUrl)
                }
                className="min-w-[260px] sm:min-w-[280px] md:min-w-0 snap-start panel rounded-2xl p-3 flex items-center gap-3.5 cursor-pointer hover:bg-white/10 transition group"
              >
                <PosterImage
                  src={item.posterUrl}
                  alt={item.animeTitle}
                  className="w-12 h-16 sm:w-14 sm:h-20 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-white truncate group-hover:text-brand transition">
                    {item.animeTitle}
                  </p>
                  <p className="text-[11px] sm:text-xs text-brand font-medium mt-1 truncate">
                    {item.episodeNumber}
                  </p>
                  <div className="w-full h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
                    <div className="w-2/3 h-full bg-brand rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Loading skeleton for catalog lists */}
      {loading && (
        <section className="relative z-10 mt-10 px-3 sm:px-4 max-w-7xl mx-auto">
          <div className="h-5 w-44 rounded-full bg-white/10 animate-pulse mb-4" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="space-y-2 animate-pulse">
                <div className="panel rounded-2xl aspect-[3/4]" />
                <div className="h-3 w-4/5 rounded-full bg-white/10" />
                <div className="h-2.5 w-1/2 rounded-full bg-white/5" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Ongoing Section */}
      {ongoing.length > 0 && (
        <section className="relative z-10 mt-8 sm:mt-10 px-3 sm:px-4 max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-3.5 sm:mb-4">
            <h2 className="text-base sm:text-lg font-display font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-brand" />
              <span>{categoryLabel} sedang tayang</span>
            </h2>
            <button onClick={() => navigate(buildPath({ name: 'schedule', source }))} className="py-2 text-sm font-bold text-brand hover:underline">
              Lihat jadwal
            </button>
          </div>

          <div className="anime-rail no-scrollbar">
            {ongoing.map((anime) => (
              <AnimeCard key={anime.animeId} anime={anime} onSelect={onSelectAnime} />
            ))}
          </div>
        </section>
      )}

      {/* Completed Section */}
      {completed.length > 0 && (
        <section className="relative z-10 mt-10 sm:mt-12 px-3 sm:px-4 max-w-7xl mx-auto">
          <h2 className="text-base sm:text-lg font-display font-bold text-white mb-3.5 sm:mb-4">
            {categoryLabel} tamat populer
          </h2>
          <div className="anime-grid">
            {completed.map((anime) => (
              <AnimeCard key={anime.animeId} anime={anime} onSelect={onSelectAnime} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
