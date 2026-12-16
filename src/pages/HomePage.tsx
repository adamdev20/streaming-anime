import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Info,
  X,
  Play,
  Sparkles,
} from 'lucide-react';
import { AnimeSource, AnimeSummary, animeApi } from '../services/animeApi';
import { UserProfile, WatchHistoryItem, userService } from '../services/userService';
import { AnimeCard } from '../components/AnimeCard';
import { PosterImage } from '../components/PosterImage';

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
  const [heroIndex, setHeroIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookmarkedHero, setBookmarkedHero] = useState(false);

  const categoryLabel = source === 'donghua' ? 'Donghua' : 'Anime';

  const NOTICE_KEY = 'snyder:donghua-notice-dismissed';
  const [noticeDismissed, setNoticeDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(NOTICE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const dismissNotice = () => {
    setNoticeDismissed(true);
    try {
      sessionStorage.setItem(NOTICE_KEY, '1');
    } catch {
      /* abaikan */
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    // Kosongkan data lama agar poster katalog sebelumnya tidak ikut tampil.
    setOngoing([]);
    setCompleted([]);

    animeApi
      .getHome(source)
      .then((data) => {
        if (!active) return;
        setOngoing(data.ongoing);
        setCompleted(data.completed);
        setHeroIndex(0);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setOngoing([]);
        setCompleted([]);
        setError(
          err instanceof Error
            ? err.message
            : `Katalog ${categoryLabel} sedang gangguan. Coba ganti kategori di atas.`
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

  const spotlightList = ongoing.slice(0, 5);
  const activeHero = spotlightList[heroIndex] || ongoing[0] || completed[0];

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
      window.alert(err instanceof Error ? err.message : 'Gagal menyimpan watchlist.');
    }
  };

  return (
    <div className="pb-28 lg:pb-20 relative">
      {/* Adaptive Ambient Glow from Hero Poster */}
      {activeHero && (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 h-[360px] sm:h-[440px] opacity-20 blur-[80px] sm:blur-[100px] transition-all duration-1000 z-0"
          style={{
            backgroundImage: `url(${activeHero.poster})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}

      {/* Error Banner */}
      {error && (
        <div className="relative z-10 pt-20 sm:pt-24 px-3 sm:px-4 max-w-6xl mx-auto">
          <div className="liquid-glass rounded-2xl p-4 border-red-500/40 flex items-center gap-3 text-xs sm:text-sm text-red-200">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Hero Spotlight Carousel */}
      <section
        className={`relative z-10 ${
          error ? 'pt-5' : 'pt-20 sm:pt-24'
        } px-3 sm:px-4 max-w-6xl mx-auto`}
      >
        {source === 'donghua' && !noticeDismissed && (
          <div
            role="note"
            className="mb-3 flex items-center gap-2 rounded-full bg-white/5 border border-white/10 px-3 py-1.5 text-[11px] sm:text-xs text-slate-300"
          >
            <Info className="w-3.5 h-3.5 text-[#f47521] shrink-0" />
            <span className="flex-1 min-w-0">
              Dari sananya donghua gak ada posternya, jadi poster dicarikan otomatis dari sumber
              lain dan bisa saja kurang pas.
            </span>
            <button
              onClick={dismissNotice}
              aria-label="Tutup peringatan"
              className="shrink-0 p-0.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {loading ? (
          <div className="liquid-glass rounded-[28px] sm:rounded-[32px] h-[340px] sm:h-[380px] animate-pulse" />
        ) : (
          activeHero && (
            <div className="relative liquid-glass rounded-[28px] sm:rounded-[32px] overflow-hidden p-5 sm:p-8 md:p-10 flex flex-col md:flex-row items-center gap-5 sm:gap-7 md:gap-10">
              {/* Blurred Background Poster + Dark Scrim */}
              <PosterImage
                src={activeHero.poster}
                lookupTitle={activeHero.title}
                alt=""
                className="absolute inset-0 w-full h-full object-cover opacity-25 blur-2xl scale-110 pointer-events-none"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#07080C]/90 via-[#07080C]/45 to-transparent pointer-events-none" />

              {/* Poster */}
              <div
                onClick={() => onSelectAnime(activeHero.animeId)}
                className="relative z-10 w-36 sm:w-44 md:w-56 shrink-0 aspect-[3/4] rounded-[20px] sm:rounded-[24px] overflow-hidden shadow-2xl border border-white/20 cursor-pointer group"
              >
                <PosterImage
                  src={activeHero.poster}
                  lookupTitle={activeHero.title}
                  alt={activeHero.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
              </div>

              {/* Hero Content */}
              <div className="relative z-10 flex-1 w-full text-center md:text-left space-y-3 sm:space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f47521]/20 border border-[#f47521]/40 text-[#f47521] text-[11px] sm:text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Spotlight • {categoryLabel.toUpperCase()}</span>
                </div>

                <h1 className="text-xl sm:text-3xl md:text-4xl font-display font-extrabold text-white leading-tight line-clamp-2">
                  {activeHero.title}
                </h1>

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-300">
                  {activeHero.episodes && (
                    <span className="px-2.5 sm:px-3 py-1 rounded-full bg-white/10 border border-white/10">
                      Episode {activeHero.episodes}
                    </span>
                  )}
                  {activeHero.releaseDay && (
                    <span className="px-2.5 sm:px-3 py-1 rounded-full bg-white/10 border border-white/10">
                      {activeHero.releaseDay}
                    </span>
                  )}
                  <span className="px-2.5 sm:px-3 py-1 rounded-full bg-white/10 border border-white/10">
                    Sub Indo
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="pt-1 sm:pt-2 flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-3">
                  <button
                    onClick={() => onSelectAnime(activeHero.animeId)}
                    className="btn-sunset-glass px-5 sm:px-6 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm font-bold text-white flex items-center gap-2 min-h-[42px]"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>Mulai Menonton</span>
                  </button>

                  <button
                    onClick={handleHeroBookmark}
                    className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs sm:text-sm font-semibold text-white flex items-center gap-2 transition min-h-[42px]"
                  >
                    {bookmarkedHero ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>Di Watchlist</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-4 h-4" />
                        <span>+ Watchlist</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Carousel Controls */}
                {spotlightList.length > 1 && (
                  <div className="pt-2 flex items-center justify-center md:justify-start gap-2">
                    <button
                      onClick={() =>
                        setHeroIndex(
                          (prev) => (prev - 1 + spotlightList.length) % spotlightList.length
                        )
                      }
                      aria-label="Sebelumnya"
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-1.5 px-1">
                      {spotlightList.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setHeroIndex(i)}
                          aria-label={`Slide ${i + 1}`}
                          className={`h-1.5 rounded-full transition-all ${
                            i === heroIndex ? 'w-7 bg-[#f47521]' : 'w-2 bg-white/25'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      onClick={() => setHeroIndex((prev) => (prev + 1) % spotlightList.length)}
                      aria-label="Berikutnya"
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </section>

      {/* Continue Watching Row (Horizontal snap scroll on mobile, 3-col grid on desktop) */}
      {history.length > 0 && (
        <section className="relative z-10 mt-8 sm:mt-10 px-3 sm:px-4 max-w-6xl mx-auto">
          <h2 className="text-base sm:text-lg font-display font-bold text-white mb-3.5 sm:mb-4 flex items-center gap-2">
            <Play className="w-4 h-4 text-[#f47521] fill-[#f47521]" />
            <span>Lanjutkan Menonton</span>
          </h2>
          <div className="flex md:grid md:grid-cols-3 gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1">
            {history.slice(0, 6).map((item) => (
              <div
                key={item.id}
                onClick={() =>
                  onPlayEpisode(item.episode_slug, item.anime_title, item.poster_url)
                }
                className="min-w-[260px] sm:min-w-[280px] md:min-w-0 snap-start liquid-glass rounded-2xl p-3 flex items-center gap-3.5 cursor-pointer hover:bg-white/10 transition group"
              >
                <PosterImage
                  src={item.poster_url}
                  lookupTitle={item.anime_title}
                  alt={item.anime_title}
                  className="w-12 h-16 sm:w-14 sm:h-20 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-white truncate group-hover:text-[#f47521] transition">
                    {item.anime_title}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#f47521] font-medium mt-1 truncate">
                    {item.episode_number}
                  </p>
                  <div className="w-full h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
                    <div className="w-2/3 h-full bg-[#f47521] rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Ongoing Section */}
      {ongoing.length > 0 && (
        <section className="relative z-10 mt-8 sm:mt-10 px-3 sm:px-4 max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-3.5 sm:mb-4">
            <h2 className="text-base sm:text-lg font-display font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#f47521]" />
              <span>{categoryLabel} Ongoing Terbaru</span>
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {ongoing.map((anime) => (
              <AnimeCard key={anime.animeId} anime={anime} onSelect={onSelectAnime} />
            ))}
          </div>
        </section>
      )}

      {/* Completed Section */}
      {completed.length > 0 && (
        <section className="relative z-10 mt-10 sm:mt-12 px-3 sm:px-4 max-w-6xl mx-auto">
          <h2 className="text-base sm:text-lg font-display font-bold text-white mb-3.5 sm:mb-4">
            {categoryLabel} Tamat Populer
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {completed.map((anime) => (
              <AnimeCard key={anime.animeId} anime={anime} onSelect={onSelectAnime} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
