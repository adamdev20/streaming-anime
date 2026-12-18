import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { StreamMeta } from '@/services/streamClient';

interface StaleBadgeProps {
  meta?: StreamMeta | null;
  className?: string;
}

/** Badge peringatan saat API mengembalikan data cache lama (meta.stale). */
export const StaleBadge: React.FC<StaleBadgeProps> = ({ meta, className = '' }) => {
  if (!meta?.stale) return null;

  const fetchedLabel = meta.fetchedAt
    ? new Date(meta.fetchedAt).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;
  const title = [
    meta.staleReason ? `Alasan: ${meta.staleReason}` : '',
    fetchedLabel ? `Diambil: ${fetchedLabel}` : '',
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <span
      title={title || 'Data diambil dari cache lama karena sumber sedang bermasalah.'}
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 ${className}`}
    >
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      <span>Data cache lama</span>
      {fetchedLabel && (
        <span className="hidden sm:inline text-amber-200/70 font-normal">
          • {fetchedLabel}
        </span>
      )}
    </span>
  );
};
