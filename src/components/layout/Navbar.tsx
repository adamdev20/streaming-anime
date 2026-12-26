import { Link, useRouterState } from '@tanstack/react-router';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { AnimeSource } from '@/app/source';
import {
  Bookmark,
  CalendarDays,
  House,
  LogIn,
  Moon,
  Search,
  Sun,
  Trophy,
} from '@/components/common/icons';
import { useAuth } from '@/features/auth/AuthProvider';
import { useTheme } from '@/features/theme/ThemeProvider';
import { resolveAvatarSrc, type UserProfile } from '@/lib/user-types';

interface NavbarProps {
  source: AnimeSource;
  onOpenAuth: () => void;
  profile: UserProfile | null;
}

const primaryLinks = [
  { label: 'Anime', key: 'anime', to: '/$source', tab: 'home', params: { source: 'anime' } },
  { label: 'Donghua', key: 'donghua', to: '/$source', tab: 'home', params: { source: 'donghua' } },
  { label: 'Jadwal', key: 'schedule', to: '/$source/schedule', tab: 'schedule', params: undefined },
  { label: 'Watchlist', key: 'watchlist', to: '/watchlist', tab: 'watchlist', params: undefined },
  {
    label: 'Leaderboard',
    key: 'leaderboard',
    to: '/leaderboard',
    tab: 'leaderboard',
    params: undefined,
  },
] as const;

/**
 * Header satu baris: transparan di atas hero, lalu berubah solid tipis saat scroll.
 * Semua tautan memakai <Link> TanStack (typed). Tautan API docs hanya di footer.
 */
export const Navbar: React.FC<NavbarProps> = ({ source, onOpenAuth, profile }) => {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { isReady } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const activeTab = pathname.endsWith('/schedule')
    ? 'schedule'
    : pathname.endsWith('/search')
      ? 'search'
      : pathname.startsWith('/watchlist')
        ? 'watchlist'
        : pathname.startsWith('/leaderboard')
          ? 'leaderboard'
          : pathname.startsWith('/profile')
            ? 'profile'
            : 'home';

  const isLinkActive = (tab: string, params?: { source: AnimeSource }) => {
    if (tab !== 'home') return activeTab === tab;
    // Anime/Donghua berbagi tab "home": aktif sesuai sumber di URL.
    return activeTab === 'home' && (!params || params.source === source);
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
          scrolled
            ? 'border-b border-hairline bg-page'
            : 'border-b border-transparent bg-gradient-to-b from-page/90 via-page/50 to-transparent'
        }`}
      >
        <nav className="mx-auto flex h-16 w-full max-w-[1500px] items-center gap-1.5 px-3 sm:gap-5 sm:px-6 lg:px-10">
          <Link
            to="/$source"
            params={{ source }}
            aria-label="SnyderStream — beranda"
            className="flex shrink-0 items-center gap-1.5"
          >
            <LogoMark className="h-7 w-7" />
            <span className="hidden font-display text-lg font-extrabold tracking-tight text-content sm:inline">
              SnyderStream
            </span>
          </Link>

          {/* Mobile/tablet: pengalih katalog Anime <-> Donghua (desktop pakai tautan di bawah). */}
          <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-hairline bg-surface/60 p-0.5 lg:hidden">
            {(['anime', 'donghua'] as const).map((s) => (
              <Link
                key={s}
                to="/$source"
                params={{ source: s }}
                aria-current={source === s ? 'page' : undefined}
                className={`rounded-full px-1.5 py-1 text-[10px] font-semibold transition-colors min-[380px]:px-2 min-[380px]:text-[11px] ${
                  source === s ? 'bg-brand text-white' : 'text-muted hover:text-content'
                }`}
              >
                {s === 'anime' ? 'Anime' : 'Donghua'}
              </Link>
            ))}
          </div>

          <div className="hidden items-center gap-1 lg:flex">
            {primaryLinks.map((item) => {
              const active = isLinkActive(item.tab, item.params);
              const className = `rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
                active ? 'text-content' : 'text-muted hover:text-content'
              }`;
              return item.to === '/$source' ? (
                <Link
                  key={item.key}
                  to="/$source"
                  params={{ source: item.params?.source ?? source }}
                  className={className}
                >
                  {item.label}
                </Link>
              ) : item.to === '/$source/schedule' ? (
                <Link
                  key={item.key}
                  to="/$source/schedule"
                  params={{ source }}
                  className={className}
                >
                  {item.label}
                </Link>
              ) : item.to === '/watchlist' ? (
                <Link key={item.key} to="/watchlist" className={className}>
                  {item.label}
                </Link>
              ) : (
                <Link key={item.key} to="/leaderboard" className={className}>
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              to="/$source/search"
              params={{ source }}
              aria-label="Cari judul"
              className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                activeTab === 'search'
                  ? 'bg-surface-2 text-content'
                  : 'text-muted hover:bg-surface-2 hover:text-content'
              }`}
            >
              <Search className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              aria-pressed={theme === 'light'}
              className="flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-content"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {profile ? (
              <Link
                to="/profile"
                aria-label="Profil"
                className="flex h-9 items-center gap-2 rounded-full pl-1 pr-1 transition-colors hover:bg-surface-2 sm:pr-3"
              >
                <Avatar profile={profile} className="h-7 w-7 rounded-full object-cover" />
                <span className="hidden max-w-[110px] truncate text-[13px] font-medium text-content sm:inline">
                  {profile.username}
                </span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                disabled={!isReady}
                aria-label="Masuk"
                className="btn btn-primary h-9 w-9 px-0 text-xs sm:w-auto sm:px-4"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Masuk</span>
              </button>
            )}
          </div>
        </nav>
      </header>

      <nav
        aria-label="Navigasi utama"
        className="dock fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 gap-0.5 border-t border-hairline bg-page/95 px-2 pt-1.5 backdrop-blur-md pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        {[
          { label: 'Beranda', icon: House, to: '/$source', tab: 'home', params: { source } },
          {
            label: 'Jadwal',
            icon: CalendarDays,
            to: '/$source/schedule',
            tab: 'schedule',
            params: { source },
          },
          { label: 'Cari', icon: Search, to: '/$source/search', tab: 'search', params: { source } },
          {
            label: 'Daftarku',
            icon: Bookmark,
            to: '/watchlist',
            tab: 'watchlist',
            params: undefined,
          },
          {
            label: 'Peringkat',
            icon: Trophy,
            to: '/leaderboard',
            tab: 'leaderboard',
            params: undefined,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.tab;
          return (
            <Link
              key={item.tab}
              to={item.to}
              params={item.params}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-lg transition-colors ${
                active ? 'text-brand' : 'text-muted hover:text-content'
              }`}
            >
              <Icon className="h-4 w-4" weight={active ? 'fill' : 'regular'} />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
};

/** Logo mark: huruf S tebal di kotak merah (sama dengan favicon.svg). */
export const LogoMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#E50914" />
    <path
      d="M43 21c-2.500-4-6.500-6-11.500-6-6.500 0-11 3.500-11 8.500 0 11 23 6 23 17 0 5-4.500 8.500-11.500 8.500-5.500 0-10-2.500-12.500-6.500"
      fill="none"
      stroke="#fff"
      strokeWidth="7"
      strokeLinecap="round"
    />
  </svg>
);

/** Avatar dengan fallback otomatis bila URL eksternal gagal dimuat. */
export const Avatar: React.FC<{
  profile: Pick<UserProfile, 'avatar_url' | 'username'>;
  className?: string;
}> = ({ profile, className }) => {
  const fallback = resolveAvatarSrc('preset:cherry', profile.username);
  const [src, setSrc] = useState(() => resolveAvatarSrc(profile.avatar_url, profile.username));
  const lastUrl = useRef(profile.avatar_url);

  useEffect(() => {
    if (lastUrl.current !== profile.avatar_url) {
      lastUrl.current = profile.avatar_url;
      setSrc(resolveAvatarSrc(profile.avatar_url, profile.username));
    }
  }, [profile.avatar_url, profile.username]);

  return (
    <img
      src={src}
      alt={profile.username}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setSrc(fallback)}
      className={className}
    />
  );
};
