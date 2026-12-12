import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Play,
  Sparkles,
} from 'lucide-react';
import { AnimeSource, AnimeSummary, animeApi } from '../services/animeApi';
import { UserProfile, WatchHistoryItem, userService } from '../services/userService';
import { AnimeCard } from '../components/AnimeCard';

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

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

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
            : `Sumber ${source} sedang gangguan. Coba ganti ke sumber lain di pojok kanan atas.`
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [source]);

  useEffect(() => {
    if (!profile) {
      setHistory([]);
      return;
    }
    userService.getWatchHistory(profile.id).then(setHistory);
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
    const added = await userService.toggleWatchlist(profile.id, {
      animeId: activeHero.animeId,
      title: activeHero.title,
      poster: activeHero.poster,
    });
    setBookmarkedHero(added);
  };

  return (
    <div className="pb-24 relative">
      {/* Adaptive Ambient Glow from Hero Poster */}
      {activeHero && (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 h-[520px] opacity-25 blur-[120px] transition-all duration-1000 z-0"
          style={{
            backgroundImage: `url(${activeHero.poster})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}

      {/* Error Banner jika sumber API sedang down */}
      {error && (
        <div className="relative z-10 pt-24 px-4 max-w-6xl mx-auto">
          <div className="liquid-glass rounded-2xl p-4 border-red-500/40 flex items-center gap-3 text-xs md:text-sm text-red-200">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Hero Spotlight Carousel */}
      <section className={`relative z-10 ${error ? 'pt-6' : 'pt-24'} px-4 max-w-6xl mx-auto`}>
        {loading ? (
          <div className="liquid-glass rounded-[32px] h-[380px] animate-pulse" />
        ) : (
          activeHero && (
            <div className="relative liquid-glass rounded-[32px] overflow-hidden p-6 md:p-10 flex flex-col md:flex-row items-center gap-6 md:gap-10">
              <img
                src={activeHero.poster}
                alt=""
                className="absolute inset-0 w-full h-full object-cover opacity-20 blur-2xl scale-110 pointer-events-none"
              />

              <div
                onClick={() => onSelectAnime(activeHero.animeId)}
                className="relative z-10 w-44 md:w-56 shrink-0 aspect-[3/4] rounded-[24px] overflow-hidden shadow-2xl border border-white/20 cursor-pointer group"
              >
                <img
                  src={activeHero.poster}
                  alt={activeHero.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
              </div>

              <div className="relative z-10 flex-1 text-center md:text-left space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f47521]/20 border border-[#f47521]/40 text-[#f47521] text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Spotlight Musim Ini • {source.toUpperCase()}</span>
                </div>

                <h1 className="text-2xl md:text-4xl font-display font-extrabold text-white leading-tight">
                  {activeHero.title}
                </h1>

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs text-slate-300">
                  {activeHero.episodes && (
                    <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10">
                      Episode {activeHero.episodes}
                    </span>
                  )}
                  {activeHero.releaseDay && (
                    <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10">
                      Rilis Setiap {activeHero.releaseDay}
                    </span>
                  )}
                  <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10">
                    Subtitle Indonesia
                  </span>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
                  <button
                    onClick={() => onSelectAnime(activeHero.animeId)}
                    className="btn-sunset-glass px-6 py-3 rounded-full text-sm font-bold text-white flex items-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>Mulai Menonton</span>
                  </button>

                  <button
                    onClick={handleHeroBookmark}
                    className="px-5 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-semibold text-white flex items-center gap-2 transition"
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

                {spotlightList.length > 1 && (
                  <div className="pt-3 flex items-center justify-center md:justify-start gap-2">
                    <button
                      onClick={() =>
                        setHeroIndex(
                          (prev) => (prev - 1 + spotlightList.length) % spotlightList.length
                        )
                      }
                      className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    {spotlightList.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setHeroIndex(i)}
                        className={`h-1.5 rounded-full transition-all ${
                          i === heroIndex ? 'w-7 bg-[#f47521]' : 'w-2 bg-white/25'
                        }`}
                      />
                    ))}
                    <button
                      onClick={() => setHeroIndex((prev) => (prev + 1) % spotlightList.length)}
                      className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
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

      {/* Continue Watching Row */}
      {history.length > 0 && (
        <section className="relative z-10 mt-10 px-4 max-w-6xl mx-auto">
          <h2 className="text-lg font-display font-bold text-white mb-4 flex items-center gap-2">
            <Play className="w-4 h-4 text-[#f47521] fill-[#f47521]" />
            <span>Lanjutkan Menonton</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {history.slice(0, 6).map((item) => (
              <div
                key={item.id}
                onClick={() =>
                  onPlayEpisode(item.episode_slug, item.anime_title, item.poster_url)
                }
                className="liquid-glass rounded-2xl p-3 flex items-center gap-3.5 cursor-pointer hover:bg-white/10 transition group"
              >
                <img
                  src={item.poster_url}
                  alt={item.anime_title}
                  className="w-14 h-20 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate group-hover:text-[#f47521] transition">
                    {item.anime_title}
                  </p>
                  <p className="text-xs text-[#f47521] font-medium mt-1 truncate">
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

      {/* Ongoing Anime Section */}
      {ongoing.length > 0 && (
        <section className="relative z-10 mt-10 px-4 max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#f47521]" />
              <span>Anime Ongoing Terbaru</span>
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {ongoing.map((anime) => (
              <AnimeCard key={anime.animeId} anime={anime} onSelect={onSelectAnime} />
            ))}
          </div>
        </section>
      )}

      {/* Completed Anime Section */}
      {completed.length > 0 && (
        <section className="relative z-10 mt-12 px-4 max-w-6xl mx-auto">
          <h2 className="text-lg font-display font-bold text-white mb-4">
            Completed / Tamat Populer
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {completed.map((anime) => (
              <AnimeCard key={anime.animeId} anime={anime} onSelect={onSelectAnime} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
