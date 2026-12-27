/**
 * Rute TanStack Router (berbasis kode, tanpa plugin file-based).
 *
 * URL lama tetap identik:
 *  /                         -> redirect ke /anime atau /donghua (terakhir dipakai)
 *  /anime  /donghua          -> beranda
 *  /:source/schedule         -> jadwal
 *  /:source/search           -> pencarian
 *  /:source/detail/:animeId  -> detail judul
 *  /:source/watch/:episodeId -> player episode
 *  /watchlist /leaderboard /profile
 *  /privacy /terms           -> halaman statis
 *  lainnya                   -> NotFound (bukan redirect paksa)
 */
import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
  useParams,
  useSearch,
} from '@tanstack/react-router';
import { AppShell } from '@/app/AppShell';
import { NotFoundPage } from '@/app/NotFoundPage';
import { type AnimeSource, isSource, storedSource } from '@/app/source';
import { DetailPage } from '@/features/detail/DetailPage';
import { HomePage } from '@/features/home/HomePage';
import { LeaderboardPage } from '@/features/leaderboard/LeaderboardPage';
import { LegalPage } from '@/features/legal/LegalPage';
import { PlayerPage } from '@/features/player/PlayerPage';
import { ProfileAndWatchlistPage } from '@/features/profile/ProfilePage';
import { SchedulePage } from '@/features/schedule/SchedulePage';
import { SearchPage } from '@/features/search/SearchPage';

/** Search param player; judul & poster dibawa supaya tidak perlu diketik ulang URL. */
export interface PlayerSearch {
  animeTitle?: string;
  posterUrl?: string;
}

/** $source bisa apa saja di URL; halaman memvalidasi sendiri (404 bila salah). */
function useSource(): AnimeSource | null {
  const { source } = useParams({ strict: false }) as { source?: string };
  return isSource(source) ? source : null;
}

const rootRoute = createRootRoute({
  component: () => (
    <>
      <AppShell>
        <Outlet />
      </AppShell>
    </>
  ),
  notFoundComponent: () => <NotFoundPage />,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // "/" tetap menjadi pintu masuk default: lanjut ke katalog terakhir dipakai.
  beforeLoad: () => {
    throw redirect({ to: '/$source', params: { source: storedSource() } });
  },
});

const sourceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$source',
  component: HomeRoute,
});

const scheduleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$source/schedule',
  component: ScheduleRoute,
});

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$source/search',
  component: SearchRoute,
});

const detailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$source/detail/$animeId',
  component: DetailRoute,
});

const watchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$source/watch/$episodeId',
  validateSearch: (search: Record<string, unknown>): PlayerSearch => ({
    animeTitle: typeof search.animeTitle === 'string' ? search.animeTitle : undefined,
    posterUrl: typeof search.posterUrl === 'string' ? search.posterUrl : undefined,
  }),
  component: WatchRoute,
});

const watchlistRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/watchlist',
  component: () => <ProfileAndWatchlistPage initialSubTab="watchlist" />,
});

const leaderboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/leaderboard',
  component: LeaderboardPage,
});

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile',
  component: () => <ProfileAndWatchlistPage initialSubTab="profile" />,
});

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/privacy',
  component: () => <LegalPage kind="privacy" />,
});

const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/terms',
  component: () => <LegalPage kind="terms" />,
});

function HomeRoute() {
  const source = useSource();
  if (!source) return <NotFoundPage />;
  return <HomePage source={source} />;
}

function ScheduleRoute() {
  const source = useSource();
  if (!source) return <NotFoundPage />;
  return <SchedulePage source={source} />;
}

function SearchRoute() {
  const source = useSource();
  if (!source) return <NotFoundPage />;
  return <SearchPage source={source} />;
}

function DetailRoute() {
  const source = useSource();
  const { animeId } = useParams({ strict: false }) as { animeId?: string };
  if (!source || !animeId) return <NotFoundPage />;
  return <DetailPage key={`${source}:${animeId}`} source={source} animeId={animeId} />;
}

function WatchRoute() {
  const source = useSource();
  const { episodeId } = useParams({ strict: false }) as { episodeId?: string };
  const search = useSearch({ strict: false }) as PlayerSearch;
  if (!source || !episodeId) return <NotFoundPage />;
  return (
    <PlayerPage
      key={`${source}:${episodeId}`}
      source={source}
      episodeId={episodeId}
      animeTitle={search.animeTitle ?? ''}
      posterUrl={search.posterUrl ?? ''}
    />
  );
}

const routeTree = rootRoute.addChildren([
  indexRoute,
  sourceRoute,
  scheduleRoute,
  searchRoute,
  detailRoute,
  watchRoute,
  watchlistRoute,
  leaderboardRoute,
  profileRoute,
  privacyRoute,
  termsRoute,
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 30_000,
  scrollRestoration: true,
  notFoundMode: 'root',
  // View Transitions API untuk pindah rute (fallback diam bila tak didukung).
  defaultViewTransition: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
