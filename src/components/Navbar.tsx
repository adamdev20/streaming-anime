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
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = progress
    ? circumference - (progress.percent / 100) * circumference
    : circumference;

  return (
    <>
      {/* Desktop & Top Floating Pill Navbar */}
      <header className="fixed top-4 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
        <nav className="pointer-events-auto liquid-glass-heavy rounded-full px-4 py-2 flex items-center gap-3 md:gap-6 max-w-5xl w-full justify-between">
          {/* Brand Logo */}
          <button
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 font-display font-extrabold tracking-tight text-white"
          >
            <span className="w-8 h-8 rounded-full btn-sunset-glass flex items-center justify-center">
              <Flame className="w-4 h-4 text-white fill-white" />
            </span>
            <span className="text-base md:text-lg">
              Liquid<span className="text-[#f47521]">Anime</span>
            </span>
          </button>

          {/* Center Navigation Links */}
          <div className="hidden md:flex items-center gap-1 bg-white/5 rounded-full p-1 border border-white/10">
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
                  className={`px-4 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1.5 ${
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

          {/* Right Controls: Source Switcher, Search & Circular XP Avatar */}
          <div className="flex items-center gap-2.5">
            <select
              value={source}
              onChange={(e) => onChangeSource(e.target.value as AnimeSource)}
              className="bg-white/5 border border-white/15 text-xs text-slate-200 rounded-full px-3 py-1.5 outline-none cursor-pointer hover:bg-white/10 transition"
              title="Sumber Anime"
            >
              <option value="otakudesu" className="bg-[#0e1018]">
                Otakudesu
              </option>
              <option value="kuramanime" className="bg-[#0e1018]">
                Kuramanime
              </option>
              <option value="oploverz" className="bg-[#0e1018]">
                Oploverz
              </option>
            </select>

            <button
              onClick={() => onNavigate('search')}
              className={`p-2 rounded-full border transition ${
                activeTab === 'search'
                  ? 'bg-[#f47521] border-[#f47521] text-white'
                  : 'bg-white/5 hover:bg-white/15 border-white/10 text-slate-200'
              }`}
              aria-label="Cari Anime"
            >
              <Search className="w-4 h-4" />
            </button>

            {profile && progress && rank ? (
              <button
                onClick={() => onNavigate('profile')}
                className="flex items-center gap-2.5 pl-1 pr-3 py-0.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 transition"
              >
                <div className="relative w-10 h-10 flex items-center justify-center">
                  {/* SVG Circular XP Ring */}
                  <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40">
                    <circle
                      cx="20"
                      cy="20"
                      r={radius}
                      fill="transparent"
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="20"
                      cy="20"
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
                    className="absolute w-7 h-7 rounded-full object-cover"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 bg-[#f47521] text-[9px] font-bold px-1.5 rounded-full text-white shadow">
                    {profile.level}
                  </span>
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-white leading-none truncate max-w-[90px]">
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
                className="btn-sunset-glass text-xs font-semibold text-white px-4 py-2 rounded-full flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </nav>
      </header>

      {/* Mobile Bottom Glass Dock */}
      <nav className="md:hidden fixed bottom-3 inset-x-4 z-50 liquid-glass-heavy rounded-full px-3 py-2 flex items-center justify-around">
        {[
          { id: 'home', label: 'Home', icon: Home },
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
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-full transition ${
                active ? 'text-[#f47521]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
