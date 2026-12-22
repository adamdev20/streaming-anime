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
  UserRound,
} from '@/components/common/icons';
import { useAuth } from '@/features/auth/AuthProvider';
import { useTheme } from '@/features/theme/ThemeProvider';
import {
  getLevelProgress,
  getRankTier,
  resolveAvatarSrc,
  type UserProfile,
} from '@/lib/user-types';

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
  const { logout, isReady } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const progress = profile ? getLevelProgress(profile.xp, profile.level) : null;
  const rank = profile ? getRankTier(profile.level) : null;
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

  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = progress
    ? circumference - (progress.percent / 100) * circumference
    : circumference;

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
            ? 'border-b border-hairline bg-page/90 backdrop-blur-md'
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
            <LogoMark className="h-7 w-7 min-[380px]:hidden" />
            <span className="hidden font-display text-[15px] font-extrabold tracking-tight text-content min-[380px]:inline sm:text-lg">
              Snyder<span className="text-brand">Stream</span>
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

            {profile && progress && rank ? (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/profile"
                  className="flex items-center gap-2 rounded-full border border-hairline bg-surface/60 py-0.5 pl-0.5 pr-1 transition-colors hover:bg-surface-2 sm:pr-3"
                >
                  <div className="relative flex h-8 w-8 items-center justify-center sm:h-9 sm:w-9">
                    <svg
                      className="h-8 w-8 -rotate-90 sm:h-9 sm:w-9"
                      viewBox="0 0 38 38"
                      aria-hidden="true"
                    >
                      <circle
                        cx="19"
                        cy="19"
                        r={radius}
                        fill="transparent"
                        stroke="var(--border-strong)"
                        strokeWidth="2.5"
                      />
                      <circle
                        cx="19"
                        cy="19"
                        r={radius}
                        fill="transparent"
                        stroke="var(--accent)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                      />
                    </svg>
                    <Avatar
                      profile={profile}
                      className="absolute h-6 w-6 rounded-full object-cover sm:h-7 sm:w-7"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-brand px-1 text-[8px] font-bold text-white sm:text-[9px]">
                      {profile.level}
                    </span>
                  </div>
                  <div className="hidden text-left sm:block">
                    <p className="max-w-[85px] truncate text-xs font-semibold leading-none text-content">
                      {profile.username}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-brand">{rank.title}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout().catch(() => undefined);
                  }}
                  className="hidden rounded-md border border-hairline px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:border-brand/40 hover:text-brand sm:inline-flex"
                >
                  Keluar
                </button>
              </div>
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

            {profile && (
              <Link
                to="/profile"
                aria-label="Profil"
                className="flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-content sm:hidden"
              >
                <UserRound className="h-4 w-4" />
              </Link>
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
              <Icon className="h-4 w-4" weight={active ? 'fill' : 'duotone'} />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
};

/** Logo mark soft (senada favicon.svg): bingkai film + tombol play. */
export const LogoMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="ss-logo-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FF5A62" />
        <stop offset="1" stopColor="#E50914" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="18" fill="#111114" />
    <rect
      x="4"
      y="4"
      width="56"
      height="56"
      rx="15"
      fill="none"
      stroke="url(#ss-logo-g)"
      strokeOpacity="0.35"
      strokeWidth="1.5"
    />
    <rect x="16" y="21" width="32" height="22" rx="7" fill="url(#ss-logo-g)" />
    <path
      d="M28.5 27.5 37 32l-8.5 4.5Z"
      fill="#111114"
      stroke="#111114"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
  </svg>
);

/** Avatar dengan fallback otomatis bila URL eksternal gagal dimuat. */
export const Avatar: React.FC<{
  profile: Pick<UserProfile, 'avatar_url' | 'username'>;
  className?: string;
}> = ({ profile, className }) => {
  const fallback = resolveAvatarSrc('preset:cherry');
  const [src, setSrc] = useState(() => resolveAvatarSrc(profile.avatar_url));
  const lastUrl = useRef(profile.avatar_url);

  useEffect(() => {
    if (lastUrl.current !== profile.avatar_url) {
      lastUrl.current = profile.avatar_url;
      setSrc(resolveAvatarSrc(profile.avatar_url));
    }
  }, [profile.avatar_url]);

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
