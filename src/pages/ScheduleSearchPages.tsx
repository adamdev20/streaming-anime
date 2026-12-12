import React, { useEffect, useState } from 'react';
import { Calendar, Search } from 'lucide-react';
import { AnimeSource, AnimeSummary, animeApi } from '../services/animeApi';
import { AnimeCard } from '../components/AnimeCard';

export const SchedulePage: React.FC<{
  source: AnimeSource;
  onSelectAnime: (animeId: string) => void;
}> = ({ source, onSelectAnime }) => {
  const [days, setDays] = useState<{ day: string; animeList: AnimeSummary[] }[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    animeApi.getSchedule(source).then((data) => {
      setDays(data);
      if (data.length > 0) setSelectedDay(data[0].day);
      setLoading(false);
    });
  }, [source]);

  const activeDayObj = days.find((d) => d.day === selectedDay) || days[0];

  return (
    <div className="pt-24 pb-24 px-4 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-2.5">
        <Calendar className="w-5 h-5 text-[#f47521]" />
        <h1 className="text-xl font-display font-bold text-white">
          Jadwal Rilis Simulcast
        </h1>
      </div>

      {/* Day Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="liquid-glass rounded-[22px] aspect-[3/4] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
          {(activeDayObj?.animeList || []).map((anime) => (
            <AnimeCard
              key={anime.animeId}
              anime={anime}
              onSelect={onSelectAnime}
              subtitleOverride={activeDayObj?.day}
            />
          ))}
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
  const [searching, setSearching] = useState(false);

  // Debounced live search (400ms)
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!query.trim()) {
        const home = await animeApi.getHome(source);
        setResults([...home.ongoing, ...home.completed]);
        return;
      }
      setSearching(true);
      const data = await animeApi.searchAnime(query.trim(), source);
      setResults(data);
      setSearching(false);
    }, 400);

    return () => clearTimeout(timer);
  }, [query, source]);

  return (
    <div className="pt-24 pb-24 px-4 max-w-6xl mx-auto space-y-6">
      <div className="liquid-glass-heavy rounded-full px-5 py-3 flex items-center gap-3 max-w-2xl mx-auto">
        <Search className="w-5 h-5 text-[#f47521]" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Cari judul anime di ${source}...`}
          className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
        />
      </div>

      {searching ? (
        <p className="text-center text-xs text-slate-400">Mencari anime...</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
          {results.map((anime) => (
            <AnimeCard key={anime.animeId} anime={anime} onSelect={onSelectAnime} />
          ))}
        </div>
      )}
    </div>
  );
};
