import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AnimeSource } from '@/services/animeApi';
import { UserProfile, userService } from '@/services/userService';
import { supabase } from '@/lib/supabase';
import {
  Route,
  buildPath,
  getStoredSource,
  navigate,
  parseRoute,
  storeSource,
  useLocation,
} from '@/app/router';
import { Navbar } from '@/components/layout/Navbar';
import { AuthModal } from '@/features/auth/AuthModal';
import { Loader2, Lock } from 'lucide-react';

// Halaman di-split per route agar bundle awal lebih kecil dan halaman yang
// sering dibuka (home/detail/player) dimuat sesuai kebutuhan.
const HomePage = lazy(() =>
  import('@/features/home/HomePage').then((m) => ({ default: m.HomePage }))
);
const DetailPage = lazy(() =>
  import('@/features/detail/DetailPage').then((m) => ({ default: m.DetailPage }))
);
const PlayerPage = lazy(() =>
  import('@/features/player/PlayerPage').then((m) => ({ default: m.PlayerPage }))
);
const SchedulePage = lazy(() =>
  import('@/features/schedule/SchedulePage').then((m) => ({ default: m.SchedulePage }))
);
const SearchPage = lazy(() =>
  import('@/features/search/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const LeaderboardPage = lazy(() =>
  import('@/features/leaderboard/LeaderboardPage').then((m) => ({
    default: m.LeaderboardPage,
  }))
);
const ProfileAndWatchlistPage = lazy(() =>
  import('@/features/profile/ProfilePage').then((m) => ({
    default: m.ProfileAndWatchlistPage,
  }))
);

function RouteFallback() {
  return (
    <div className="pt-32 flex justify-center text-muted">
      <Loader2 className="w-6 h-6 animate-spin" />
    </div>
  );
}

export function App() {
  const location = useLocation();
  const parsed = parseRoute(location.pathname);
  const [pref, setPref] = useState<AnimeSource>(getStoredSource);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [pendingPlay, setPendingPlay] = useState<{
    path: string;
    state: Record<string, unknown>;
  } | null>(null);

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
    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data: { session } }) => {
        if (session?.user) {
          const p = await userService.getProfile(session.user.id);
          if (active) setProfile(p);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        userService.getProfile(session.user.id).then((p) => {
          if (active) {
            setProfile(p);
            setAuthReady(true);
          }
        });
      } else {
        setProfile(null);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Setelah login berhasil, lanjutkan ke episode yang tadi ingin ditonton.
  useEffect(() => {
    if (profile && pendingPlay) {
      const { path, state } = pendingPlay;
      setPendingPlay(null);
      setAuthOpen(false);
      setAuthReason(null);
      navigate(path, { state });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [profile, pendingPlay]);

  const openAuth = () => {
    setPendingPlay(null);
    setAuthReason(null);
    setAuthOpen(true);
  };

  const go = (path: string, state?: Record<string, unknown>) => {
    setPendingPlay(null);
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
    const path = buildPath({ name: 'player', source, episodeId });
    const state = { animeTitle, posterUrl };

    // Wajib login untuk menonton.
    if (authReady && !profile) {
      setPendingPlay({ path, state });
      setAuthReason('Masuk dulu untuk mulai menonton');
      setAuthOpen(true);
      return;
    }
    go(path, state);
  };

  const handleBackFromDetail = () => {
    if (window.history.state?.app) {
      window.history.back();
    } else {
      go(buildPath({ name: 'home', source }));
    }
  };

  return (
    <div className="min-h-screen bg-ink text-slate-100">
      <Navbar
        activeTab={route.name}
        onNavigate={handleNavigateTab}
        source={source}
        onChangeSource={handleChangeSource}
        profile={profile}
        onOpenAuth={openAuth}
      />

      <main>
        <Suspense fallback={<RouteFallback />}>
        {route.name === 'home' && (
          <HomePage
            key={source}
            source={source}
            profile={profile}
            onSelectAnime={handleSelectAnime}
            onPlayEpisode={handlePlayEpisode}
            onOpenAuth={openAuth}
          />
        )}

        {route.name === 'schedule' && (
          <SchedulePage key={source} source={source} onSelectAnime={handleSelectAnime} />
        )}

        {route.name === 'search' && (
          <SearchPage key={source} source={source} onSelectAnime={handleSelectAnime} />
        )}

        {route.name === 'leaderboard' && <LeaderboardPage profile={profile} />}

        {(route.name === 'profile' || route.name === 'watchlist') && (
          <ProfileAndWatchlistPage
            initialSubTab={route.name === 'watchlist' ? 'watchlist' : 'profile'}
            profile={profile}
            onProfileUpdated={setProfile}
            onSelectAnime={handleSelectAnime}
            onOpenAuth={openAuth}
            onLogout={() => {
              setProfile(null);
              go(buildPath({ name: 'home', source }));
            }}
          />
        )}

        {route.name === 'detail' && (
          <DetailPage
            key={`${source}:${route.animeId}`}
            animeId={route.animeId}
            source={source}
            profile={profile}
            onBack={handleBackFromDetail}
            onPlayEpisode={handlePlayEpisode}
            onOpenAuth={openAuth}
          />
        )}

        {route.name === 'player' && !authReady && (
          <div className="pt-32 flex justify-center text-muted">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        )}

        {route.name === 'player' && authReady && !profile && (
          <div className="pt-28 sm:pt-32 px-4 max-w-md mx-auto text-center">
            <div className="panel rounded-[28px] p-7 space-y-4">
              <div className="mx-auto w-12 h-12 rounded-2xl btn-primary flex items-center justify-center">
                <Lock className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-lg font-display font-bold text-white">Masuk untuk menonton</h2>
              <p className="text-xs text-muted">
                Kamu harus masuk dulu untuk menonton anime dan donghua. Gratis, dan riwayat
                tontonanmu ikut tersimpan.
              </p>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  onClick={() => {
                    setAuthReason('Masuk dulu untuk mulai menonton');
                    setAuthOpen(true);
                  }}
                  className="btn-primary px-6 py-2.5 rounded-full text-xs font-bold "
                >
                  Masuk / Daftar
                </button>
                <button
                  onClick={() => go(buildPath({ name: 'home', source }))}
                  className="px-6 py-2.5 rounded-full text-xs font-semibold text-slate-300 hover:text-white panel"
                >
                  Kembali ke beranda
                </button>
              </div>
            </div>
          </div>
        )}

        {route.name === 'player' && authReady && profile && (
          <PlayerPage
            key={`${source}:${route.episodeId}`}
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
        </Suspense>
      </main>

      <AuthModal
        isOpen={authOpen}
        reason={authReason}
        onClose={() => {
          setAuthOpen(false);
          setAuthReason(null);
        }}
      />
    </div>
  );
}

export default App;
