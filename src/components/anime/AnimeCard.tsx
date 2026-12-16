import { toDay } from '@/utils/locale';
import React, { useEffect, useState } from 'react';
import { Play, Star } from 'lucide-react';
import { AnimeSource, AnimeSummary, fetchPoster } from '@/services/animeApi';
import { PosterImage } from '@/components/anime/PosterImage';

interface AnimeCardProps {
  anime: AnimeSummary;
  onSelect: (animeId: string) => void;
  subtitleOverride?: string;
  /** Isi bila daftar tidak menyertakan poster, supaya diambil dari detail. */
  posterSource?: AnimeSource;
}

export const AnimeCard: React.FC<AnimeCardProps> = ({
  anime,
  onSelect,
  subtitleOverride,
  posterSource,
}) => {
  const [fetched, setFetched] = useState('');

  useEffect(() => {
    if (anime.poster || !posterSource) return;
    let active = true;
    fetchPoster(anime.animeId, posterSource).then((url) => {
      if (active) setFetched(url);
    });
    return () => {
      active = false;
    };
  }, [anime.animeId, anime.poster, posterSource]);

  return (
    <button type="button" onClick={() => onSelect(anime.animeId)} className="anime-card-content group block w-full text-left">
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-surface">
        <PosterImage src={anime.poster || fetched} alt={anime.title} loading="lazy"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
        {anime.score && (
          <span className="chip absolute top-2 right-2"><Star className="w-3 h-3 fill-amber-300 text-amber-300" />{anime.score}</span>
        )}
        {anime.episodes && <span className="chip absolute bottom-2 left-2">Ep {anime.episodes}</span>}
        <span className="absolute inset-0 hidden sm:flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition">
          <span className="btn-primary w-12 h-12 rounded-full flex items-center justify-center"><Play className="w-5 h-5 fill-white" /></span>
        </span>
      </div>
      <h3 className="mt-2 text-sm font-bold leading-snug line-clamp-2 group-hover:text-brand">{anime.title}</h3>
      <p className="text-xs text-muted truncate">{subtitleOverride || toDay(anime.releaseDay) || anime.latestReleaseDate || 'Sub Indo'}</p>
    </button>
  );
};
