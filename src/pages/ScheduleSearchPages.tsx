import React, { useEffect, useState } from 'react';
import { Calendar, Search, X } from 'lucide-react';
import { AnimeSource, AnimeSummary, animeApi } from '../services/animeApi';
import { AnimeCard } from '../components/AnimeCard';

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export const SchedulePage: React.FC<{
  source: AnimeSource;
  onSelectAnime: (animeId: string) => void;
}> = ({ source, onSelectAnime }) => {
  const [days, setDays] = useState<{ day: string; animeList: AnimeSummary[] }[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const categoryLabel = source === 'donghua' ? 'Donghua' : 'Anime';

  useEffect(() => {
    let active = true;
    setLoading(true);
    animeApi
      .getSchedule(source)
      .then((data) => {
        if (!active) return;
        setDays(data);
        if (data.length > 0) {
          const todayName = INDONESIAN_DAYS[new Date().getDay()].toLowerCase();
          const matchedToday = data.find((d) =>
            d.day.toLowerCase().includes(todayName)
          );
          setSelectedDay(matchedToday ? matchedToday.day : data[0].day);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setDays([]);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [source]);

  const activeDayObj = days.find((d) => d.day === selectedDay) || days[0];

  return (
    <div className="pt-20 sm:pt-24 pb-28 lg:pb-20 px-3 sm:px-4 max-w-6xl mx-auto space-y-5 sm:space-y-6">
      <div className="flex items-center gap-2.5">
        <Calendar className="w-5 h-5 text-[#f47521]" />
        <h1 className="text-lg sm:text-xl font-display font-bold text-white">
          Jadwal Rilis {categoryLabel}
        </h1>
      </div>

      {/* Day Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {days.map((d) => (
          <button
            key={d.day}
            onClick={() => setSelectedDay(d.day)}
            className={`px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition ${
              selectedDay === d.day
                ? 'btn-sunset-glass text-white'
                : 'liquid-glass text-slate-300 hover:text-white'
            }`}
          >
            {d.day}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="liquid-glass rounded-[22px] aspect-[3/4] animate-pulse" />
          ))}
        </div>
      ) : (activeDayObj?.animeList || []).length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {(activeDayObj?.animeList || []).map((anime) => (
            <AnimeCard
              key={anime.animeId}
              anime={anime}
              onSelect={onSelectAnime}
              subtitleOverride={activeDayObj?.day}
              posterSource={source}
            />
          ))}
        </div>
      ) : (
        <div className="liquid-glass rounded-2xl p-8 text-center text-xs sm:text-sm text-slate-400">
          Jadwal rilis untuk kategori {categoryLabel} belum tersedia.
        </div>
      )}
    </div>
  );
};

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
    <div className="pt-20 sm:pt-24 pb-28 lg:pb-20 px-3 sm:px-4 max-w-6xl mx-auto space-y-5 sm:space-y-6">
      <div className="liquid-glass-heavy rounded-full px-4 sm:px-5 py-2.5 sm:py-3 flex items-center gap-3 max-w-2xl mx-auto">
        <Search className="w-4 h-4 sm:w-5 sm:h-5 text-[#f47521] shrink-0" />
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
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="liquid-glass rounded-[22px] aspect-[3/4] animate-pulse" />
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {results.map((anime) => (
            <AnimeCard key={anime.animeId} anime={anime} onSelect={onSelectAnime} />
          ))}
        </div>
      ) : (
        <div className="liquid-glass rounded-2xl p-8 text-center text-xs sm:text-sm text-slate-400">
          Tidak ada hasil ditemukan untuk "{query}" di katalog {categoryLabel}.
        </div>
      )}
    </div>
  );
};
