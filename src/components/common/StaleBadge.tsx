import type { FC } from 'react';
import { AlertTriangle } from '@/components/common/icons';
import type { StreamMeta } from '@/services/streamClient';

interface StaleBadgeProps {
  meta?: StreamMeta | null;
  className?: string;
}

/** Badge peringatan saat API mengembalikan data cache lama (meta.stale). */
export const StaleBadge: FC<StaleBadgeProps> = ({ meta, className = '' }) => {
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
      className={`inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 ${className}`}
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span>Data cache lama</span>
      {fetchedLabel && (
        <span className="hidden font-normal text-amber-300/70 sm:inline">• {fetchedLabel}</span>
      )}
    </span>
  );
};
