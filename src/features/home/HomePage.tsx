import { Link, useNavigate } from '@tanstack/react-router';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { type AnimeSource, storeSource } from '@/app/source';
import { AnimeCard } from '@/components/anime/AnimeCard';
import { PosterImage } from '@/components/anime/PosterImage';
import { AlertCircle, Check, Play, Plus } from '@/components/common/icons';
import { Rail } from '@/components/common/Rail';
import { StaleBadge } from '@/components/common/StaleBadge';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAuthDialog } from '@/features/auth/useAuthDialog';
import { useHome } from '@/lib/catalog-queries';
import { useToggleWatchlist, useWatchHistory, useWatchlistStatus } from '@/lib/user-queries';
import { getFriendlyErrorMessage } from '@/services/animeApi';
import { getLocalWatchHistory, subscribeLocalHistory } from '@/services/localHistory';
import { toDay } from '@/utils/locale';
import { seriesTitle } from '@/utils/title';

/**
 * Beranda katalog ala Netflix: hero full-bleed, Continue Watching, dan Top 10.
 * Data dari TanStack Query (cache & dedupe dengan Search).
 */
export const HomePage: React.FC<{ source: AnimeSource }> = ({ source }) => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { openAuth } = useAuthDialog();
  const homeQuery = useHome(source);
  const historyQuery = useWatchHistory(Boolean(profile));
  const [heroIndex, setHeroIndex] = useState(0);
  const [localHistory, setLocalHistory] = useState(getLocalWatchHistory);

  const ongoing = homeQuery.data?.ongoing ?? [];
  const completed = homeQuery.data?.completed ?? [];
  const meta = homeQuery.data?.meta ?? null;
  const loading = homeQuery.isPending;
  const error = homeQuery.error ? getFriendlyErrorMessage(homeQuery.error) : null;

  useEffect(() => {
    storeSource(source);
  }, [source]);

  useEffect(() => subscribeLocalHistory(() => setLocalHistory(getLocalWatchHistory())), []);

  const spotlightList = ongoing.slice(0, 5);
  const activeHero = spotlightList[heroIndex] || ongoing[0] || completed[0];
  const heroRank = spotlightList.findIndex((item) => item.animeId === activeHero?.animeId) + 1;
  const watchlistStatus = useWatchlistStatus(activeHero?.animeId ?? '', Boolean(profile));
  const toggleWatchlist = useToggleWatchlist();

  // Reset indeks hero saat data katalog berganti (mis. Anime -> Donghua).
  // biome-ignore lint/correctness/useExhaustiveDependencies: sengaja hanya bergantung pada sumber katalog.
  useEffect(() => {
    setHeroIndex(0);
  }, [source]);

  // Clamp bila jumlah spotlight berubah.
  useEffect(() => {
    if (heroIndex >= spotlightList.length) setHeroIndex(0);
  }, [heroIndex, spotlightList.length]);

  useEffect(() => {
    if (spotlightList.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % spotlightList.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [spotlightList.length]);

  const continueItems = useMemo(() => {
    const items: Array<{
      key: string;
      episodeId: string;
      animeTitle: string;
      posterUrl: string;
      episodeNumber: string;
      progress: number;
    }> = [];
    const seen = new Set<string>();

    for (const entry of localHistory) {
      if (entry.source !== source || seen.has(entry.episodeId) || !entry.posterUrl) continue;
      seen.add(entry.episodeId);
      const epMatch = Number(
        entry.episodeNumber?.match(/\d+/)?.[0] ?? entry.episodeTitle?.match(/\d+/)?.[0]
      );
      items.push({
        key: `local:${entry.episodeId}`,
        episodeId: entry.episodeId,
        animeTitle: seriesTitle(entry.animeTitle),
        posterUrl: entry.posterUrl,
        episodeNumber: entry.episodeNumber || entry.episodeTitle || 'Episode terakhir',
        // Progres sebenarnya tidak disimpan per detik; tampilkan indikator ringan.
        progress: Number.isFinite(epMatch) ? 0.35 : 0.35,
      });
    }

    for (const item of historyQuery.data ?? []) {
      if (seen.has(item.episode_slug)) continue;
      seen.add(item.episode_slug);
      const localPoster = localHistory.find(
        (entry) => entry.source === source && entry.animeId === item.anime_slug
      )?.posterUrl;
      const posterUrl = item.poster_url || localPoster || '';
      if (!posterUrl) continue;
      items.push({
        key: `server:${item.id}`,
        episodeId: item.episode_slug,
        animeTitle: seriesTitle(item.anime_title),
        posterUrl,
        episodeNumber: item.episode_number,
        progress: 0.35,
      });
    }

    return items.slice(0, 8);
  }, [localHistory, historyQuery.data, source]);

  const trending = useMemo(() => [...ongoing, ...completed].slice(0, 10), [ongoing, completed]);

  const openPlayer = (episodeId: string, animeTitle: string, posterUrl: string) => {
    navigate({
      to: '/$source/watch/$episodeId',
      params: { source, episodeId },
      search: { animeTitle, posterUrl },
    });
  };

  const handleHeroBookmark = () => {
    if (!activeHero) return;
    if (!profile) {
      openAuth('Masuk untuk menyimpan judul ke Daftar Saya');
      return;
    }
    toggleWatchlist.mutate({
      animeId: activeHero.animeId,
      title: activeHero.title,
      poster: activeHero.poster,
    });
  };

  return (
    <div className="relative pb-24 lg:pb-16">
      {/* ============ HERO COMPACT SPLIT ============ */}
      <section className="relative overflow-hidden border-b border-hairline">
        {loading ? (
          <div className="relative w-full">
            <div className="skeleton absolute inset-0 rounded-none opacity-40" />
            <div className="relative mx-auto flex max-w-[1500px] flex-col gap-4 px-4 pb-10 pt-24 sm:px-6 sm:pt-28 lg:flex-row lg:items-center lg:justify-between lg:px-10 lg:pb-12 lg:pt-32">
              <div className="max-w-xl space-y-3">
                <div className="skeleton h-3 w-28" />
                <div className="skeleton h-10 w-3/4 max-w-xl" />
                <div className="skeleton h-3 w-1/2 max-w-md" />
                <div className="skeleton h-3 w-2/3 max-w-sm" />
                <div className="flex gap-2 pt-2">
                  <div className="skeleton h-11 w-40" />
                  <div className="skeleton h-11 w-32" />
                </div>
              </div>
              <div className="skeleton hidden aspect-[2/3] w-56 rounded-xl lg:block" />
            </div>
          </div>
        ) : activeHero ? (
          <div key={activeHero.animeId} className="hero-fade relative">
            {/* Ambient: poster diblur sebagai cahaya latar, dibuat netral di kedua tema. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <PosterImage
                src={activeHero.poster}
                alt=""
                loading="eager"
                fetchPriority="high"
                className="absolute inset-0 h-full w-full scale-110 object-cover object-top opacity-30 blur-3xl"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-page via-page/85 to-page/40" />
              <div className="absolute inset-0 bg-gradient-to-t from-page via-page/50 to-page/30" />
            </div>

            <div className="relative mx-auto max-w-[1500px] px-4 pb-8 pt-24 sm:px-6 sm:pt-28 lg:px-10 lg:pb-12 lg:pt-32">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
                <div className="flex gap-4">
                  {/* Poster kecil di mobile/tablet; desktop memakai poster besar di kanan. */}
                  <Link
                    to="/$source/detail/$animeId"
                    params={{ source, animeId: activeHero.animeId }}
                    aria-label={`Lihat detail ${activeHero.title}`}
                    className="shrink-0 self-start lg:hidden"
                  >
                    <div className="aspect-[2/3] w-20 overflow-hidden rounded-lg border border-hairline bg-surface-2 shadow-lg sm:w-24">
                      <PosterImage
                        src={activeHero.poster}
                        alt={activeHero.title}
                        loading="eager"
                        fetchPriority="high"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </Link>
                  <div className="min-w-0 max-w-2xl">
                    <p className="mb-2.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
                      <span className="h-1 w-1 rounded-full bg-brand" />
                      Pilihan {source === 'donghua' ? 'Donghua' : 'Anime'} untukmu
                    </p>
                    <h1 className="font-display text-3xl font-extrabold leading-[1.05] text-content sm:text-4xl lg:text-5xl">
                      {activeHero.title}
                    </h1>
                    <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted">
                      {activeHero.episodes && <span>Episode {activeHero.episodes}</span>}
                      {toDay(activeHero.releaseDay) && (
                        <span>· {toDay(activeHero.releaseDay)}</span>
                      )}
                      <span>· Sub Indo</span>
                      {heroRank > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-content">
                          · <span className="text-brand">#{heroRank}</span> Sedang Tren
                        </span>
                      )}
                    </div>
                    <p className="mt-3 line-clamp-2 max-w-md text-sm leading-relaxed text-muted sm:line-clamp-3">
                      Streaming {activeHero.title} Sub Indo dengan jadwal rilis terbaru, daftar
                      episode lengkap, dan pengalaman menonton tanpa gangguan iklan berlapis.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      <Link
                        to="/$source/detail/$animeId"
                        params={{ source, animeId: activeHero.animeId }}
                        className="btn btn-primary h-11 px-6 text-sm"
                      >
                        <Play className="h-4 w-4 fill-current" /> Tonton Sekarang
                      </Link>
                      <button
                        type="button"
                        onClick={handleHeroBookmark}
                        disabled={toggleWatchlist.isPending}
                        className="btn btn-secondary h-11 px-5 text-sm"
                      >
                        {watchlistStatus.data ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                        {watchlistStatus.data ? 'Tersimpan' : 'Watchlist'}
                      </button>
                    </div>

                    {spotlightList.length > 1 && (
                      <div className="mt-5 flex items-center gap-2">
                        {spotlightList.map((item, i) => (
                          <button
                            key={item.animeId}
                            type="button"
                            onClick={() => setHeroIndex(i)}
                            aria-label={`Tampilkan pilihan ${i + 1}`}
                            aria-pressed={i === heroIndex}
                            className="py-2"
                          >
                            <span
                              className={`block h-1 rounded-full transition-all ${
                                i === heroIndex
                                  ? 'w-8 bg-brand'
                                  : 'w-4 bg-faint/40 hover:bg-faint/70'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Poster portrait 2:3 sebagai kartu, bukan latar penuh. */}
                <div className="hidden shrink-0 lg:block">
                  <Link
                    to="/$source/detail/$animeId"
                    params={{ source, animeId: activeHero.animeId }}
                    className="group/hero-poster block"
                    aria-label={`Lihat detail ${activeHero.title}`}
                  >
                    <div className="aspect-[2/3] w-44 overflow-hidden rounded-xl border border-hairline bg-surface-2 shadow-2xl transition-transform duration-300 group-hover/hero-poster:-translate-y-1 xl:w-52 2xl:w-56">
                      <PosterImage
                        src={activeHero.poster}
                        alt={activeHero.title}
                        loading="eager"
                        fetchPriority="high"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {error && (
        <div className="mx-auto mt-6 max-w-[1500px] px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3 rounded-lg border border-brand/40 bg-brand-soft p-4 text-xs text-content sm:text-sm">
            <AlertCircle className="h-5 w-5 shrink-0 text-brand" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {meta?.stale && (
        <div className="mx-auto mt-4 max-w-[1500px] px-4 sm:px-6 lg:px-10">
          <StaleBadge meta={meta} />
        </div>
      )}

      <div className="mx-auto max-w-[1500px] space-y-9 px-4 pt-8 sm:px-6 sm:pt-10 lg:px-10">
        {/* ============ LANJUT NONTON ============ */}
        {continueItems.length > 0 && (
          <Rail title="Lanjut Nonton" subtitle="Lanjutkan dari episode terakhir">
            {continueItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => openPlayer(item.episodeId, item.animeTitle, item.posterUrl)}
                className="group/cw w-[72vw] shrink-0 snap-start text-left sm:w-[300px] md:w-[320px]"
              >
                <div className="relative aspect-video overflow-hidden rounded-md bg-surface-2 ring-1 ring-hairline transition duration-200 [@media(hover:hover)]:group-hover/cw:-translate-y-0.5 [@media(hover:hover)]:group-hover/cw:ring-faint/50">
                  <PosterImage
                    src={item.posterUrl}
                    alt={item.animeTitle}
                    className="h-full w-full object-cover opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                  <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white opacity-0 ring-1 ring-white/40 backdrop-blur-sm transition-opacity duration-200 [@media(hover:hover)]:group-hover/cw:opacity-100">
                    <Play className="h-4 w-4 fill-current" />
                  </span>
                  <span className="absolute inset-x-2 bottom-2 truncate text-[11px] font-semibold text-white">
                    {item.episodeNumber}
                  </span>
                  {/* Progress bar tipis di bawah thumbnail */}
                  <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/25">
                    <div
                      className="h-full bg-brand"
                      style={{ width: `${Math.round(item.progress * 100)}%` }}
                    />
                  </div>
                </div>
                <p className="mt-1.5 truncate text-[13px] font-medium text-content group-hover/cw:text-brand">
                  {item.animeTitle}
                </p>
              </button>
            ))}
          </Rail>
        )}

        {/* ============ TOP 10 / SEDANG TREN ============ */}
        {trending.length > 0 && (
          <Rail
            title="Top 10 Sedang Tren"
            subtitle={
              source === 'donghua'
                ? 'Donghua paling banyak ditonton'
                : 'Anime paling banyak ditonton'
            }
          >
            {trending.map((anime, index) => (
              <Link
                key={anime.animeId}
                to="/$source/detail/$animeId"
                params={{ source, animeId: anime.animeId }}
                className="group/top flex shrink-0 snap-start items-end pl-1"
              >
                <span
                  aria-hidden="true"
                  className="-mr-5 select-none font-display text-[110px] font-extrabold leading-[0.8] text-transparent [-webkit-text-stroke:2px_var(--border-strong)] sm:text-[128px]"
                >
                  {index + 1}
                </span>
                <span className="relative block w-[112px] shrink-0 sm:w-[124px]">
                  <span className="block aspect-[2/3] overflow-hidden rounded-md bg-surface-2 ring-1 ring-hairline transition duration-200 group-hover/top:ring-faint/60">
                    <PosterImage
                      src={anime.poster}
                      alt={anime.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover/top:scale-[1.03]"
                    />
                  </span>
                </span>
              </Link>
            ))}
          </Rail>
        )}

        {/* ============ SEDANG TAYANG ============ */}
        {ongoing.length > 0 && (
          <section>
            <div className="mb-3 flex items-end justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-content sm:text-xl">
                {source === 'donghua' ? 'Donghua' : 'Anime'} sedang tayang
              </h2>
              <Link
                to="/$source/schedule"
                params={{ source }}
                className="shrink-0 text-[13px] font-semibold text-brand hover:text-brand-hover"
              >
                Lihat jadwal
              </Link>
            </div>
            <div className="anime-rail no-scrollbar">
              {ongoing.map((anime) => (
                <AnimeCard key={anime.animeId} anime={anime} source={source} />
              ))}
            </div>
          </section>
        )}

        {loading && (
          <section>
            <div className="skeleton mb-4 h-5 w-44" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="space-y-2">
                  <div className="skeleton aspect-[3/4] w-full" />
                  <div className="skeleton h-3 w-4/5" />
                  <div className="skeleton h-2.5 w-1/2" />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ============ TAMAT POPULER ============ */}
        {completed.length > 0 && (
          <section>
            <h2 className="mb-3 font-display text-lg font-bold text-content sm:text-xl">
              {source === 'donghua' ? 'Donghua' : 'Anime'} tamat populer
            </h2>
            <div className="anime-grid">
              {completed.map((anime) => (
                <AnimeCard key={anime.animeId} anime={anime} source={source} />
              ))}
            </div>
          </section>
        )}
      </div>

      {!loading && !activeHero && !error && (
        <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-10">
          <div className="rounded-lg border border-hairline bg-surface p-10 text-center text-sm text-muted">
            Katalog belum tersedia untuk kategori ini.
          </div>
        </div>
      )}
    </div>
  );
};
