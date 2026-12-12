import React, { useEffect, useState } from 'react';
import { AnimeSource } from './services/animeApi';
import { UserProfile, userService } from './services/userService';
import { supabase } from './lib/supabase';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { DetailPage } from './pages/DetailPage';
import { PlayerPage } from './pages/PlayerPage';
import { SchedulePage, SearchPage } from './pages/ScheduleSearchPages';
import { LeaderboardPage, ProfileAndWatchlistPage } from './pages/CommunityPage';

type ViewState =
  | { name: 'home' }
  | { name: 'schedule' }
  | { name: 'search' }
  | { name: 'leaderboard' }
  | { name: 'watchlist' }
  | { name: 'profile' }
  | { name: 'detail'; animeId: string }
  | { name: 'player'; episodeId: string; animeTitle: string; posterUrl: string };

export function App() {
  const [view, setView] = useState<ViewState>({ name: 'home' });
  const [source, setSource] = useState<AnimeSource>('anime');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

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

  const handleChangeSource = (nextSource: AnimeSource) => {
    setSource(nextSource);
    // Kembali ke beranda jika sedang di detail/player agar tidak terjadi slug mismatch antar katalog
    if (view.name === 'detail' || view.name === 'player') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setView({ name: 'home' });
    }
  };

  const handleNavigateTab = (tab: string) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setView({ name: tab } as ViewState);
  };

  const handleSelectAnime = (animeId: string) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setView({ name: 'detail', animeId });
  };

  const handlePlayEpisode = (episodeId: string, animeTitle: string, posterUrl: string) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setView({ name: 'player', episodeId, animeTitle, posterUrl });
  };

  return (
    <div className="min-h-screen bg-[#07080C] text-slate-100">
      <Navbar
        activeTab={view.name}
        onNavigate={handleNavigateTab}
        source={source}
        onChangeSource={handleChangeSource}
        profile={profile}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main>
        {view.name === 'home' && (
          <HomePage
            source={source}
            profile={profile}
            onSelectAnime={handleSelectAnime}
            onPlayEpisode={handlePlayEpisode}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view.name === 'schedule' && (
          <SchedulePage source={source} onSelectAnime={handleSelectAnime} />
        )}

        {view.name === 'search' && (
          <SearchPage source={source} onSelectAnime={handleSelectAnime} />
        )}

        {view.name === 'leaderboard' && <LeaderboardPage profile={profile} />}

        {(view.name === 'profile' || view.name === 'watchlist') && (
          <ProfileAndWatchlistPage
            initialSubTab={view.name}
            profile={profile}
            onProfileUpdated={setProfile}
            onSelectAnime={handleSelectAnime}
            onOpenAuth={() => setAuthOpen(true)}
            onLogout={() => {
              setProfile(null);
              setView({ name: 'home' });
            }}
          />
        )}

        {view.name === 'detail' && (
          <DetailPage
            animeId={view.animeId}
            source={source}
            profile={profile}
            onBack={() => setView({ name: 'home' })}
            onPlayEpisode={handlePlayEpisode}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view.name === 'player' && (
          <PlayerPage
            episodeId={view.episodeId}
            animeTitle={view.animeTitle}
            posterUrl={view.posterUrl}
            source={source}
            profile={profile}
            onSelectEpisode={(epId) =>
              handlePlayEpisode(epId, view.animeTitle, view.posterUrl)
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
