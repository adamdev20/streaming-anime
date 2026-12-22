import { Link } from '@tanstack/react-router';
import type React from 'react';
import { Compass } from '@/components/common/icons';

/** Halaman 404 SPA untuk rute yang tidak dikenal (bukan redirect paksa). */
export const NotFoundPage: React.FC<{ title?: string; message?: string }> = ({
  title = 'Halaman tidak ditemukan',
  message = 'Alamat yang kamu buka tidak ada atau sudah dipindahkan.',
}) => (
  <div className="mx-auto max-w-md px-4 pb-24 pt-28 text-center sm:pt-32">
    <div className="space-y-4 rounded-lg border border-hairline bg-surface p-6 sm:p-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
        <Compass className="h-6 w-6 text-brand" />
      </div>
      <p className="font-display text-4xl font-extrabold text-content">404</p>
      <h1 className="text-lg font-bold text-content">{title}</h1>
      <p className="text-xs text-muted">{message}</p>
      <Link
        to="/$source"
        params={{ source: 'anime' }}
        className="btn btn-primary h-10 px-5 text-xs"
      >
        Kembali ke beranda
      </Link>
    </div>
  </div>
);
