import React, { useEffect, useState } from 'react';
import { Play, Star } from 'lucide-react';
import { AnimeSource, AnimeSummary, fetchPoster } from '../services/animeApi';
import { PosterImage } from './PosterImage';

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
    <div
      onClick={() => onSelect(anime.animeId)}
      className="anime-card-content group relative flex flex-col cursor-pointer rounded-[20px] sm:rounded-[22px] overflow-hidden liquid-glass transition-all duration-300 hover:-translate-y-1 hover:border-white/30 active:scale-[0.98]"
    >
      {/* Poster Image */}
      <div className="relative aspect-[3/4] overflow-hidden bg-white/5">
        <PosterImage
          src={anime.poster || fetched}
          lookupTitle={anime.title}
          alt={anime.title}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-[#07080C]/15 to-transparent opacity-90" />

        {/* Top Floating Glass Pills */}
        <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-1">
          {anime.episodes && (
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10px] font-semibold bg-black/65 backdrop-blur-md border border-white/15 text-white truncate max-w-[68%]">
              Ep {anime.episodes}
            </span>
          )}
          {anime.score && (
            <span className="ml-auto px-2 py-0.5 sm:py-1 rounded-full text-[10px] font-bold bg-[#f47521]/90 backdrop-blur-md text-white flex items-center gap-1 shrink-0">
              <Star className="w-2.5 h-2.5 fill-white" /> {anime.score}
            </span>
          )}
        </div>

        {/* Hover Play Glass Button */}
        <div className="hidden sm:flex absolute inset-0 items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <span className="w-11 h-11 rounded-full btn-sunset-glass flex items-center justify-center shadow-xl">
            <Play className="w-5 h-5 text-white fill-white ml-0.5" />
          </span>
        </div>
      </div>

      {/* Title & Meta */}
      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between">
        <h3 className="text-xs sm:text-sm font-semibold text-white line-clamp-2 min-h-[2.25rem] sm:min-h-[2.5rem] leading-snug group-hover:text-[#f47521] transition-colors">
          {anime.title}
        </h3>
        <p className="text-[10px] sm:text-[11px] text-slate-400 mt-1.5 truncate">
          {subtitleOverride || anime.releaseDay || anime.latestReleaseDate || 'Sub Indo'}
        </p>
      </div>
    </div>
  );
};
