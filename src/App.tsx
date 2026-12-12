import React, { useEffect, useState } from 'react';
import { AnimeSource } from './services/animeApi';
import { UserProfile, userService } from './services/userService';
import { supabase } from './lib/supabase';
import {
  Route,
  buildPath,
  getStoredSource,
  navigate,
  parseRoute,
  storeSource,
  useLocation,
} from './lib/router';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { DetailPage } from './pages/DetailPage';
import { PlayerPage } from './pages/PlayerPage';
import { SchedulePage, SearchPage } from './pages/ScheduleSearchPages';
import { LeaderboardPage, ProfileAndWatchlistPage } from './pages/CommunityPage';

export function App() {
  const location = useLocation();
  const parsed = parseRoute(location.pathname);
  const [pref, setPref] = useState<AnimeSource>(getStoredSource);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  // URL tidak dikenal (termasuk "/") -> arahkan ke beranda sumber terakhir.
  const route: Route = parsed ?? { name: 'home', source: pref };
  const source: AnimeSource = 'source' in route ? route.source : pref;

  useEffect(() => {
    if (!parsed) navigate(buildPath({ name: 'home', source: pref }), { replace: true });
  }, [parsed, pref]);

  // Ingat katalog terakhir (anime/donghua), dipakai untuk halaman global & "/".
  const routeSource = 'source' in route ? route.source : undefined;
  useEffect(() => {
    if (routeSource) {
      storeSource(routeSource);
      setPref(routeSource);
    }
  }, [routeSource]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        userService.getProfile(session.user.id).then(setProfile);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        userService.getProfile(session.user.id).then(setProfile);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const go = (path: string, state?: Record<string, unknown>) => {
    if (path !== window.location.pathname) {
      navigate(path, { state });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeSource = (next: AnimeSource) => {
    if (next === source) return;
    if (route.name === 'home' || route.name === 'schedule' || route.name === 'search') {
      go(buildPath({ name: route.name, source: next }));
    } else if ('source' in route) {
      // Detail/player memakai slug khusus katalog -> kembali ke beranda katalog baru.
      go(buildPath({ name: 'home', source: next }));
    } else {
      storeSource(next);
      setPref(next);
    }
  };

  const handleNavigateTab = (tab: string) => {
    switch (tab) {
      case 'home':
      case 'schedule':
      case 'search':
        return go(buildPath({ name: tab, source }));
      case 'leaderboard':
      case 'watchlist':
      case 'profile':
        return go(buildPath({ name: tab }));
    }
  };

  const handleSelectAnime = (animeId: string) => {
    go(buildPath({ name: 'detail', source, animeId }));
  };

  const handlePlayEpisode = (episodeId: string, animeTitle: string, posterUrl: string) => {
    go(buildPath({ name: 'player', source, episodeId }), { animeTitle, posterUrl });
  };

  const handleBackFromDetail = () => {
    if (window.history.state?.app) {
      window.history.back();
    } else {
      go(buildPath({ name: 'home', source }));
    }
  };

  return (
    <div className="min-h-screen bg-[#07080C] text-slate-100">
      <Navbar
        activeTab={route.name}
        onNavigate={handleNavigateTab}
        source={source}
        onChangeSource={handleChangeSource}
        profile={profile}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main>
        {route.name === 'home' && (
          <HomePage
            source={source}
            profile={profile}
            onSelectAnime={handleSelectAnime}
            onPlayEpisode={handlePlayEpisode}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {route.name === 'schedule' && (
          <SchedulePage source={source} onSelectAnime={handleSelectAnime} />
        )}

        {route.name === 'search' && (
          <SearchPage source={source} onSelectAnime={handleSelectAnime} />
        )}

        {route.name === 'leaderboard' && <LeaderboardPage profile={profile} />}

        {(route.name === 'profile' || route.name === 'watchlist') && (
          <ProfileAndWatchlistPage
            initialSubTab={route.name === 'watchlist' ? 'watchlist' : 'profile'}
            profile={profile}
            onProfileUpdated={setProfile}
            onSelectAnime={handleSelectAnime}
            onOpenAuth={() => setAuthOpen(true)}
            onLogout={() => {
              setProfile(null);
              go(buildPath({ name: 'home', source }));
            }}
          />
        )}

        {route.name === 'detail' && (
          <DetailPage
            animeId={route.animeId}
            source={source}
            profile={profile}
            onBack={handleBackFromDetail}
            onPlayEpisode={handlePlayEpisode}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {route.name === 'player' && (
          <PlayerPage
            episodeId={route.episodeId}
            animeTitle={String(location.state.animeTitle || '')}
            posterUrl={String(location.state.posterUrl || '')}
            source={source}
            profile={profile}
            onSelectEpisode={(epId) =>
              handlePlayEpisode(
                epId,
                String(location.state.animeTitle || ''),
                String(location.state.posterUrl || '')
              )
            }
            onProfileUpdated={setProfile}
          />
        )}
      </main>

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

export default App;
