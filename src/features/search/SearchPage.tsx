import React, { useEffect, useState } from 'react';
import { Calendar, Search, X } from 'lucide-react';
import { AnimeSource, AnimeSummary, animeApi } from '@/services/animeApi';
import { AnimeCard } from '@/components/anime/AnimeCard';

export const SearchPage: React.FC<{
  source: AnimeSource;
  onSelectAnime: (animeId: string) => void;
}> = ({ source, onSelectAnime }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AnimeSummary[]>([]);
  const [searching, setSearching] = useState(true);

  const categoryLabel = source === 'donghua' ? 'Donghua' : 'Anime';

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        if (!query.trim()) {
          const home = await animeApi.getHome(source);
          if (active) setResults([...home.ongoing, ...home.completed]);
          return;
        }
        if (active) setSearching(true);
        const data = await animeApi.searchAnime(query.trim(), source);
        if (active) setResults(data);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, source]);

  return (
    <div className="pt-20 sm:pt-24 pb-28 lg:pb-20 px-3 sm:px-4 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      <div className="panel-float rounded-full px-4 sm:px-5 py-2.5 sm:py-3 flex items-center gap-3 max-w-2xl mx-auto">
        <Search className="w-4 h-4 sm:w-5 sm:h-5 text-brand shrink-0" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Cari judul ${categoryLabel.toLowerCase()} Sub Indo...`}
          className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-400 outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Hapus pencarian"
            className="p-1 rounded-full bg-white/10 text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {searching ? (
        <div className="anime-grid">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="panel rounded-[22px] aspect-[3/4] animate-pulse" />
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className="anime-grid">
          {results.map((anime) => (
            <AnimeCard key={anime.animeId} anime={anime} onSelect={onSelectAnime} />
          ))}
        </div>
      ) : (
        <div className="panel rounded-2xl p-8 text-center text-xs sm:text-sm text-muted">
          Tidak ada hasil ditemukan untuk "{query}" di katalog {categoryLabel}.
        </div>
      )}
    </div>
  );
};
