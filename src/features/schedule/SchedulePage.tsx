import { dayOrder, toDay, today } from '@/utils/locale';
import React, { useEffect, useState } from 'react';
import { AlertCircle, Calendar } from 'lucide-react';
import {
  AnimeSource,
  AnimeSummary,
  StreamMeta,
  animeApi,
  getFriendlyErrorMessage,
} from '@/services/animeApi';
import { AnimeCard } from '@/components/anime/AnimeCard';
import { StaleBadge } from '@/components/common/StaleBadge';

export const SchedulePage: React.FC<{
  source: AnimeSource;
  onSelectAnime: (animeId: string) => void;
}> = ({ source, onSelectAnime }) => {
  const [days, setDays] = useState<{ day: string; animeList: AnimeSummary[] }[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<StreamMeta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const categoryLabel = source === 'donghua' ? 'Donghua' : 'Anime';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setMeta(null);
    animeApi
      .getSchedule(source)
      .then((data) => {
        if (!active) return;
        const sorted = data.days
          .map((d) => ({ ...d, day: toDay(d.day) }))
          .sort((a, b) => dayOrder(a.day) - dayOrder(b.day));
        setDays(sorted);
        setMeta(data.meta);
        setSelectedDay(sorted.find((d) => d.day === today())?.day ?? sorted[0]?.day ?? '');
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setDays([]);
        setMeta(null);
        setError(getFriendlyErrorMessage(err));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [source]);

  const activeDayObj = days.find((d) => d.day === selectedDay) || days[0];

  return (
    <div className="pt-20 sm:pt-24 pb-28 lg:pb-20 px-3 sm:px-4 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <Calendar className="w-5 h-5 text-brand" />
        <h1 className="text-lg sm:text-xl font-display font-bold text-white">
          Jadwal Rilis {categoryLabel}
        </h1>
        <StaleBadge meta={meta} />
      </div>

      {error && (
        <div className="panel rounded-2xl p-4 border-red-500/40 flex items-center gap-3 text-xs sm:text-sm text-red-200">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Day Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {days.map((d) => (
          <button
            key={d.day}
            onClick={() => setSelectedDay(d.day)}
            className={`px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition ${
              selectedDay === d.day
                ? 'btn-primary '
                : 'panel text-slate-300 hover:text-white'
            }`}
          >
            {d.day}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="anime-grid">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="space-y-2 animate-pulse">
              <div className="panel rounded-[22px] aspect-[3/4]" />
              <div className="h-3 w-4/5 rounded-full bg-white/10" />
              <div className="h-2.5 w-1/2 rounded-full bg-white/5" />
            </div>
          ))}
        </div>
      ) : (activeDayObj?.animeList || []).length > 0 ? (
        <div className="anime-grid">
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
        <div className="panel rounded-2xl p-8 text-center text-xs sm:text-sm text-muted">
          {error
            ? 'Jadwal gagal dimuat. Coba lagi beberapa saat lagi.'
            : `Jadwal rilis untuk kategori ${categoryLabel} belum tersedia.`}
        </div>
      )}
    </div>
  );
};

