import { Link } from '@tanstack/react-router';
import type React from 'react';
import { SNYDER_API_BASE_URL } from '@/services/streamClient';

const linkClass = 'text-muted transition-colors hover:text-content';

/** Footer ringkas horizontal; tautan API hanya ada di sini (bukan di header). */
export const Footer: React.FC = () => (
  <footer className="mt-14 border-t border-hairline bg-subtle px-4 pb-28 pt-9 lg:pb-9">
    <div className="mx-auto flex max-w-[1500px] flex-col gap-4 px-1 sm:px-2 lg:px-6">
      <p className="font-display text-lg font-extrabold tracking-tight text-faint/70">
        SnyderStream
      </p>

      <nav
        aria-label="Tautan footer"
        className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]"
      >
        <Link to="/privacy" className={linkClass}>
          Tentang
        </Link>
        <span aria-hidden="true" className="text-hairline">
          |
        </span>
        <a href={SNYDER_API_BASE_URL} target="_blank" rel="noopener" className={linkClass}>
          API Docs
        </a>
        <span aria-hidden="true" className="text-hairline">
          |
        </span>
        <Link to="/privacy" className={linkClass}>
          Privacy Policy
        </Link>
        <span aria-hidden="true" className="text-hairline">
          |
        </span>
        <Link to="/terms" className={linkClass}>
          Terms of Use
        </Link>
        <span aria-hidden="true" className="text-hairline">
          |
        </span>
        <a href="https://adamsnyder.my.id" target="_blank" rel="noopener" className={linkClass}>
          Ekosistem
        </a>
      </nav>

      <div className="space-y-1 text-[11px] leading-relaxed text-faint">
        <p>Streaming anime &amp; donghua Sub Indo. Katalog dan media dari SnyderAPI.</p>
        <p>© 2026 SnyderStream · Dibuat oleh Adam Snyder.</p>
      </div>
    </div>
  </footer>
);
