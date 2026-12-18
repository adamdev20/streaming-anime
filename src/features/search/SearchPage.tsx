import React, { useEffect, useState } from 'react';
import { AlertCircle, Search, X } from 'lucide-react';
import {
  AnimeSource,
  AnimeSummary,
  StreamMeta,
  animeApi,
  getFriendlyErrorMessage,
} from '@/services/animeApi';
import { AnimeCard } from '@/components/anime/AnimeCard';
import { StaleBadge } from '@/components/common/StaleBadge';

export const SearchPage: React.FC<{
  source: AnimeSource;
  onSelectAnime: (animeId: string) => void;
}> = ({ source, onSelectAnime }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AnimeSummary[]>([]);
  const [meta, setMeta] = useState<StreamMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(true);

  const categoryLabel = source === 'donghua' ? 'Donghua' : 'Anime';

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      setError(null);
      setMeta(null);
      try {
        if (!query.trim()) {
          const home = await animeApi.getHome(source);
          if (active) {
            setResults([...home.ongoing, ...home.completed]);
            setMeta(home.meta);
          }
          return;
        }
        const data = await animeApi.searchAnime(query.trim(), source);
        if (active) {
          setResults(data.list);
          setMeta(data.meta);
        }
      } catch (err: unknown) {
        if (active) {
          setResults([]);
          setMeta(null);
          setError(getFriendlyErrorMessage(err));
        }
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

      {meta?.stale && (
        <div className="flex justify-center">
          <StaleBadge meta={meta} />
        </div>
      )}

      {error && (
        <div className="panel rounded-2xl p-4 border-red-500/40 flex items-center gap-3 text-xs sm:text-sm text-red-200 max-w-2xl mx-auto">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {searching ? (
        <div className="anime-grid">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="space-y-2 animate-pulse">
              <div className="panel rounded-[22px] aspect-[3/4]" />
              <div className="h-3 w-4/5 rounded-full bg-white/10" />
              <div className="h-2.5 w-1/2 rounded-full bg-white/5" />
            </div>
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
          {error
            ? 'Pencarian gagal dimuat. Coba lagi beberapa saat lagi.'
            : query.trim()
              ? `Tidak ada hasil ditemukan untuk "${query}" di katalog ${categoryLabel}.`
              : `Katalog ${categoryLabel} belum tersedia.`}
        </div>
      )}
    </div>
  );
};
