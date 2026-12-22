import type React from 'react';
import { useEffect, useState } from 'react';
import type { AnimeSource } from '@/app/source';
import { AnimeCard } from '@/components/anime/AnimeCard';
import { AlertCircle, SearchX, X } from '@/components/common/icons';
import { StaleBadge } from '@/components/common/StaleBadge';
import { useHome, useSearch } from '@/lib/catalog-queries';
import { getFriendlyErrorMessage } from '@/services/animeApi';

export const SearchPage: React.FC<{ source: AnimeSource }> = ({ source }) => {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 400);
    return () => clearTimeout(timer);
  }, [query]);

  // Tanpa kata kunci: tampilkan katalog awal dari cache Home yang sama
  // (tidak ada request ganda).
  const homeQuery = useHome(source);
  const searchQuery = useSearch(source, debounced);
  const isBrowsing = !debounced;

  const results = isBrowsing
    ? [...(homeQuery.data?.ongoing ?? []), ...(homeQuery.data?.completed ?? [])]
    : (searchQuery.data?.list ?? []);
  const meta = isBrowsing ? homeQuery.data?.meta : searchQuery.data?.meta;
  const searching = isBrowsing ? homeQuery.isPending : searchQuery.isPending;
  const activeError = isBrowsing ? homeQuery.error : searchQuery.error;
  const error = activeError ? getFriendlyErrorMessage(activeError) : null;
  const categoryLabel = source === 'donghua' ? 'Donghua' : 'Anime';

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 px-4 pb-24 pt-20 sm:px-6 sm:pt-24 lg:px-10 lg:pb-16">
      <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-lg border border-hairline bg-surface px-4 py-3 focus-within:border-faint/60">
        <SearchX className="h-4 w-4 shrink-0 text-brand sm:h-5 sm:w-5" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Cari judul ${categoryLabel.toLowerCase()} Sub Indo`}
          aria-label="Kata kunci pencarian"
          className="w-full bg-transparent text-sm text-content placeholder:text-faint outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Hapus pencarian"
            className="shrink-0 rounded-full bg-surface-2 p-1 text-muted transition-colors hover:text-content"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {meta?.stale && (
        <div className="flex justify-center">
          <StaleBadge meta={meta} />
        </div>
      )}

      {error && (
        <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-lg border border-brand/40 bg-brand-soft p-4 text-xs text-content sm:text-sm">
          <AlertCircle className="h-5 w-5 shrink-0 text-brand" />
          <span>{error}</span>
        </div>
      )}

      {searching ? (
        <div className="anime-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <div key={n} className="space-y-2">
              <div className="skeleton aspect-[3/4] w-full" />
              <div className="skeleton h-3 w-4/5" />
              <div className="skeleton h-2.5 w-1/2" />
            </div>
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className="anime-grid">
          {results.map((anime) => (
            <AnimeCard key={anime.animeId} anime={anime} source={source} />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-hairline bg-surface p-8 text-center text-sm text-muted">
          {error
            ? 'Pencarian gagal dimuat. Coba lagi beberapa saat lagi.'
            : debounced
              ? `Tidak ada hasil ditemukan untuk "${debounced}" di katalog ${categoryLabel}.`
              : `Katalog ${categoryLabel} belum tersedia.`}
        </div>
      )}
    </div>
  );
};
