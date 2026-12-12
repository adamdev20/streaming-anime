import React from 'react';
import {
  Bookmark,
  Calendar,
  Flame,
  Home,
  LogIn,
  Search,
  Trophy,
  User,
} from 'lucide-react';
import { AnimeSource } from '../services/animeApi';
import { UserProfile, getLevelProgress, getRankTier } from '../services/userService';

interface NavbarProps {
  activeTab: string;
  onNavigate: (tab: string) => void;
  source: AnimeSource;
  onChangeSource: (src: AnimeSource) => void;
  profile: UserProfile | null;
  onOpenAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onNavigate,
  source,
  onChangeSource,
  profile,
  onOpenAuth,
}) => {
  const progress = profile ? getLevelProgress(profile.xp, profile.level) : null;
  const rank = profile ? getRankTier(profile.level) : null;

  // Circular SVG XP ring math
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = progress
    ? circumference - (progress.percent / 100) * circumference
    : circumference;

  return (
    <>
      {/* Top Floating Pill Navbar */}
      <header className="fixed top-3 sm:top-4 inset-x-0 z-50 flex justify-center px-3 sm:px-4 pointer-events-none">
        <nav className="pointer-events-auto liquid-glass-heavy rounded-full px-3 sm:px-4 py-1.5 sm:py-2 flex items-center gap-2 sm:gap-4 max-w-6xl w-full justify-between">
          {/* Brand Logo */}
          <button
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 font-display font-extrabold tracking-tight text-white shrink-0"
          >
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full btn-sunset-glass flex items-center justify-center shrink-0">
              <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white fill-white" />
            </span>
            <span className="text-sm sm:text-base md:text-lg">
              Snyder<span className="text-[#f47521]">Stream</span>
            </span>
          </button>

          {/* Desktop Center Navigation Links */}
          <div className="hidden lg:flex items-center gap-1 bg-white/5 rounded-full p-1 border border-white/10">
            {[
              { id: 'home', label: 'Beranda', icon: Home },
              { id: 'schedule', label: 'Jadwal', icon: Calendar },
              { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
              { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-white/15 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive ? 'text-[#f47521]' : 'text-slate-400'
                    }`}
                  />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Right Controls: Anime/Donghua Pill Toggle, Search (Desktop) & XP Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Anime / Donghua Segmented Switcher */}
            <div
              role="group"
              aria-label="Pilih Kategori"
              className="flex items-center bg-white/5 border border-white/15 rounded-full p-0.5"
            >
              <button
                type="button"
                onClick={() => onChangeSource('anime')}
                className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition ${
                  source === 'anime'
                    ? 'bg-[#f47521] text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Anime
              </button>
              <button
                type="button"
                onClick={() => onChangeSource('donghua')}
                className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition ${
                  source === 'donghua'
                    ? 'bg-[#f47521] text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Donghua
              </button>
            </div>

            {/* Search button (hidden on mobile because Search is in the bottom dock) */}
            <button
              onClick={() => onNavigate('search')}
              className={`hidden md:flex p-2 rounded-full border transition ${
                activeTab === 'search'
                  ? 'bg-[#f47521] border-[#f47521] text-white'
                  : 'bg-white/5 hover:bg-white/15 border-white/10 text-slate-200'
              }`}
              aria-label="Cari Judul"
            >
              <Search className="w-4 h-4" />
            </button>

            {profile && progress && rank ? (
              <button
                onClick={() => onNavigate('profile')}
                className="flex items-center gap-2 pl-0.5 pr-1 sm:pr-3 py-0.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 transition"
              >
                <div className="relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center">
                  <svg className="w-8 h-8 sm:w-9 sm:h-9 -rotate-90" viewBox="0 0 38 38">
                    <circle
                      cx="19"
                      cy="19"
                      r={radius}
                      fill="transparent"
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="19"
                      cy="19"
                      r={radius}
                      fill="transparent"
                      stroke="#f47521"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                    />
                  </svg>
                  <img
                    src={profile.avatar_url}
                    alt={profile.username}
                    className="absolute w-6 h-6 sm:w-7 sm:h-7 rounded-full object-cover"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 bg-[#f47521] text-[8px] sm:text-[9px] font-bold px-1 rounded-full text-white shadow">
                    {profile.level}
                  </span>
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-white leading-none truncate max-w-[85px]">
                    {profile.username}
                  </p>
                  <p className="text-[10px] text-[#f47521] font-medium mt-0.5">
                    {rank.title}
                  </p>
                </div>
              </button>
            ) : (
              <button
                onClick={onOpenAuth}
                className="btn-sunset-glass text-[11px] sm:text-xs font-semibold text-white px-3 sm:px-4 py-1.5 sm:py-2 rounded-full flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </nav>
      </header>

      {/* Mobile & Tablet Bottom Glass Dock */}
      <nav
        aria-label="Navigasi Utama"
        className="lg:hidden fixed bottom-2.5 inset-x-3 z-50 liquid-glass-heavy rounded-[24px] px-1.5 py-1.5 grid grid-cols-6 gap-0.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        {[
          { id: 'home', label: 'Beranda', icon: Home },
          { id: 'schedule', label: 'Jadwal', icon: Calendar },
          { id: 'search', label: 'Cari', icon: Search },
          { id: 'watchlist', label: 'List', icon: Bookmark },
          { id: 'leaderboard', label: 'Rank', icon: Trophy },
          { id: 'profile', label: 'Profil', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() =>
                item.id === 'profile' && !profile ? onOpenAuth() : onNavigate(item.id)
              }
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition ${
                active
                  ? 'bg-[#f47521]/15 text-[#f47521]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
