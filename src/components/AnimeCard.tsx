import React from 'react';
import { Play, Star } from 'lucide-react';
import { AnimeSummary } from '../services/animeApi';

interface AnimeCardProps {
  anime: AnimeSummary;
  onSelect: (animeId: string) => void;
  subtitleOverride?: string;
}

export const AnimeCard: React.FC<AnimeCardProps> = ({
  anime,
  onSelect,
  subtitleOverride,
}) => {
  return (
    <div
      onClick={() => onSelect(anime.animeId)}
      className="group relative cursor-pointer rounded-[22px] overflow-hidden liquid-glass transition-all duration-300 hover:scale-[1.03] hover:border-white/30"
    >
      {/* Poster Image */}
      <div className="relative aspect-[3/4] overflow-hidden bg-white/5">
        <img
          src={anime.poster}
          alt={anime.title}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-[#07080C]/20 to-transparent opacity-90" />

        {/* Top Floating Glass Pills */}
        <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-1.5">
          {anime.episodes && (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-black/55 backdrop-blur-md border border-white/15 text-white">
              Ep {anime.episodes}
            </span>
          )}
          {anime.score && (
            <span className="px-2 py-1 rounded-full text-[10px] font-bold bg-[#f47521]/85 backdrop-blur-md text-white flex items-center gap-1">
              <Star className="w-2.5 h-2.5 fill-white" /> {anime.score}
            </span>
          )}
        </div>

        {/* Hover Play Glass Button */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <span className="w-12 h-12 rounded-full btn-sunset-glass flex items-center justify-center shadow-xl">
            <Play className="w-5 h-5 text-white fill-white ml-0.5" />
          </span>
        </div>
      </div>

      {/* Title & Meta */}
      <div className="p-3">
        <h3 className="text-xs md:text-sm font-semibold text-white line-clamp-2 group-hover:text-[#f47521] transition-colors">
          {anime.title}
        </h3>
        <p className="text-[11px] text-slate-400 mt-1 truncate">
          {subtitleOverride || anime.releaseDay || anime.latestReleaseDate || 'Sub Indo'}
        </p>
      </div>
    </div>
  );
};
