import { useNavigate } from '@tanstack/react-router';
import type React from 'react';
import { useMemo, useState } from 'react';
import type { AnimeSource } from '@/app/source';
import { AnimeCard } from '@/components/anime/AnimeCard';
import { AlertCircle, CalendarDays } from '@/components/common/icons';
import { StaleBadge } from '@/components/common/StaleBadge';
import { useSchedule } from '@/lib/catalog-queries';
import { getFriendlyErrorMessage } from '@/services/animeApi';
import { dayOrder, toDay, today } from '@/utils/locale';

export const SchedulePage: React.FC<{ source: AnimeSource }> = ({ source }) => {
  const scheduleQuery = useSchedule(source);
  const [selectedDay, setSelectedDay] = useState<string>('');
  const navigate = useNavigate();

  const days = useMemo(() => {
    const raw = scheduleQuery.data?.days ?? [];
    return raw
      .map((d) => ({ ...d, day: toDay(d.day) }))
      .sort((a, b) => dayOrder(a.day) - dayOrder(b.day));
  }, [scheduleQuery.data]);

  const effectiveDay =
    selectedDay || days.find((d) => d.day === today())?.day || days[0]?.day || '';
  const activeDayObj = days.find((d) => d.day === effectiveDay) || days[0];
  const error = scheduleQuery.error ? getFriendlyErrorMessage(scheduleQuery.error) : null;

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 px-4 pb-24 pt-20 sm:px-6 sm:pt-24 lg:px-10 lg:pb-16">
      <div className="flex flex-wrap items-center gap-2.5">
        <CalendarDays className="h-5 w-5 text-brand" />
        <h1 className="font-display text-lg font-bold text-content sm:text-xl">
          Jadwal Rilis {source === 'donghua' ? 'Donghua' : 'Anime'}
        </h1>
        <StaleBadge meta={scheduleQuery.data?.meta} />
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-brand/40 bg-brand-soft p-4 text-xs text-content sm:text-sm">
          <AlertCircle className="h-5 w-5 shrink-0 text-brand" />
          <span>{error}</span>
        </div>
      )}

      <div className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1">
        {days.map((d) => {
          const active = effectiveDay === d.day;
          return (
            <button
              key={d.day}
              type="button"
              onClick={() => setSelectedDay(d.day)}
              aria-pressed={active}
              className={`shrink-0 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-brand text-white'
                  : 'border border-hairline bg-surface text-muted hover:text-content'
              }`}
            >
              {d.day}
            </button>
          );
        })}
      </div>

      {scheduleQuery.isPending ? (
        <div className="anime-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="space-y-2">
              <div className="skeleton aspect-[3/4] w-full" />
              <div className="skeleton h-3 w-4/5" />
              <div className="skeleton h-2.5 w-1/2" />
            </div>
          ))}
        </div>
      ) : (activeDayObj?.animeList || []).length > 0 ? (
        <div className="anime-grid">
          {(activeDayObj?.animeList || []).map((anime) => (
            <AnimeCard
              key={anime.animeId}
              anime={anime}
              source={source}
              subtitleOverride={activeDayObj?.day}
              withPosterFallback
            />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-hairline bg-surface p-8 text-center text-sm text-muted">
          {error
            ? 'Jadwal gagal dimuat. Coba lagi beberapa saat lagi.'
            : `Jadwal rilis untuk kategori ${source === 'donghua' ? 'Donghua' : 'Anime'} belum tersedia.`}
        </div>
      )}

      <div className="pt-1">
        <button
          type="button"
          onClick={() => navigate({ to: '/$source', params: { source } })}
          className="btn btn-secondary h-9 px-4 text-xs"
        >
          Kembali ke beranda
        </button>
      </div>
    </div>
  );
};
