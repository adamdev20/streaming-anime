import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from '@/components/common/icons';

interface RailProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  /** Item langka (mis. Top 10) tetap bisa digeser walau layar lebar. */
  className?: string;
}

/**
 * Baris horizontal dengan scroll-snap native dan tombol panah di desktop.
 * Tombol disembunyikan otomatis saat tidak ada lagi yang bisa digeser.
 */
export const Rail: React.FC<RailProps> = ({ title, subtitle, action, children, className }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateArrows();
    el.addEventListener('scroll', updateArrows, { passive: true });
    const ro = new ResizeObserver(updateArrows);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', updateArrows);
      ro.disconnect();
    };
  }, [updateArrows]);

  const scrollBy = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  return (
    <section className="group/rail relative">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="section-title font-display text-lg font-bold text-content sm:text-xl">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>

      <div className="relative">
        <button
          type="button"
          aria-label="Geser ke kiri"
          onClick={() => scrollBy(-1)}
          className={`absolute left-0 top-1/2 z-20 hidden h-16 w-9 -translate-y-1/2 items-center justify-center rounded-md bg-page/80 text-content backdrop-blur-sm transition-opacity hover:bg-page lg:flex ${
            canPrev ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div
          ref={trackRef}
          className={`no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2 ${className ?? ''}`}
        >
          {children}
        </div>

        <button
          type="button"
          aria-label="Geser ke kanan"
          onClick={() => scrollBy(1)}
          className={`absolute right-0 top-1/2 z-20 hidden h-16 w-9 -translate-y-1/2 items-center justify-center rounded-md bg-page/80 text-content backdrop-blur-sm transition-opacity hover:bg-page lg:flex ${
            canNext ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
};
