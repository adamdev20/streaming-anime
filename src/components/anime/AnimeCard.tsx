import { Link } from '@tanstack/react-router';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { PosterImage } from '@/components/anime/PosterImage';
import { Play, Star } from '@/components/common/icons';
import { type AnimeSource, type AnimeSummary, fetchPoster } from '@/services/animeApi';
import { toDay } from '@/utils/locale';

interface AnimeCardProps {
  anime: AnimeSummary;
  source: AnimeSource;
  subtitleOverride?: string;
  /** Isi bila daftar tidak menyertakan poster, supaya diambil dari detail. */
  withPosterFallback?: boolean;
}

export const AnimeCard: React.FC<AnimeCardProps> = ({
  anime,
  source,
  subtitleOverride,
  withPosterFallback = false,
}) => {
  // Jadwal hanya berisi judul + id: poster diambil saat kartu mendekati layar,
  // lewat antrean maksimal 3 request supaya tidak kena rate limit.
  const cardRef = useRef<HTMLAnchorElement>(null);
  const [fetched, setFetched] = useState('');
  const needsPoster = withPosterFallback && !anime.poster && Boolean(anime.animeId);

  useEffect(() => {
    const node = cardRef.current;
    if (!needsPoster || !node) return;
    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void fetchPoster(anime.animeId, source).then((url) => {
          if (active) setFetched(url);
        });
      },
      { rootMargin: '200px' }
    );
    observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [needsPoster, anime.animeId, source]);

  const poster = anime.poster || fetched;

  return (
    <Link
      ref={cardRef}
      to="/$source/detail/$animeId"
      params={{ source, animeId: anime.animeId }}
      className="group block w-full text-left"
    >
      <div className="poster-frame relative aspect-[3/4] overflow-hidden rounded-md bg-surface-2 ring-1 ring-hairline transition duration-200 group-hover:ring-faint/50">
        <PosterImage
          src={poster}
          alt={anime.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {anime.score && (
          <span className="chip absolute right-2 top-2">
            <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
            {anime.score}
          </span>
        )}
        {anime.episodes && (
          <span className="chip absolute bottom-2 left-2">Ep {anime.episodes}</span>
        )}
        <span className="absolute inset-0 hidden items-center justify-center bg-black/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 sm:flex">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-white">
            <Play className="h-5 w-5 fill-current" />
          </span>
        </span>
      </div>
      <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-content transition-colors group-hover:text-brand">
        {anime.title}
      </h3>
      <p className="truncate text-xs text-muted">
        {subtitleOverride || toDay(anime.releaseDay) || anime.latestReleaseDate || 'Sub Indo'}
      </p>
    </Link>
  );
};
