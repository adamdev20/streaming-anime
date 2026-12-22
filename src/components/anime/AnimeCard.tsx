import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type React from 'react';
import { PosterImage } from '@/components/anime/PosterImage';
import { Play, Star } from '@/components/common/icons';
import { detailQueryOptions } from '@/lib/catalog-queries';
import type { AnimeSource, AnimeSummary } from '@/services/animeApi';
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
  // Jadwal hanya berisi judul + id: poster diambil dari cache detail Query
  // (dedupe otomatis, dibatasi hanya saat kartu benar-benar dirender).
  const detailQuery = useQuery({
    ...detailQueryOptions(source, anime.animeId),
    enabled: withPosterFallback && !anime.poster && Boolean(anime.animeId),
  });

  const poster = anime.poster || detailQuery.data?.poster || '';

  return (
    <Link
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
