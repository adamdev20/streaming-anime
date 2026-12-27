import { Link } from '@tanstack/react-router';
import type React from 'react';
import { API_DOCS_URL } from '@/services/streamClient';

const linkClass = 'text-muted transition-colors hover:text-content';

export const Footer: React.FC = () => (
  <footer className="mt-14 border-t border-hairline px-4 pb-28 pt-8 sm:px-6 lg:px-10 lg:pb-8">
    <div className="mx-auto max-w-[1500px] space-y-4">
      <img
        src="/brand/logo.webp"
        alt="SnyderStream"
        width={600}
        height={640}
        loading="lazy"
        className="h-auto w-32"
      />
      <p className="max-w-xl text-[13px] leading-relaxed text-muted">
        Tempat nonton anime dan donghua subtitle Indonesia. Cek jadwal rilis, lanjutkan episode
        terakhir, simpan judul favorit ke watchlist, dan ngobrol di kolom diskusi tiap episode.
        Katalog dan video berasal dari sumber pihak ketiga lewat SnyderAPI; SnyderStream tidak
        menyimpan berkas video.
      </p>
      <nav aria-label="Tautan footer" className="flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        <a href={API_DOCS_URL} target="_blank" rel="noopener" className={linkClass}>
          API Docs
        </a>
        <Link to="/privacy" className={linkClass}>
          Kebijakan Privasi
        </Link>
        <Link to="/terms" className={linkClass}>
          Ketentuan
        </Link>
      </nav>
      <p className="text-xs text-faint">© 2026 SnyderStream. Dibuat oleh Adam Snyder.</p>
    </div>
  </footer>
);
