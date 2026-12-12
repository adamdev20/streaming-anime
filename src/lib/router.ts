import { useEffect, useState } from 'react';
import type { AnimeSource } from '../services/animeApi';

/**
 * Router ringan berbasis History API (tanpa dependency tambahan).
 *
 *  /                       -> redirect ke /anime atau /donghua (terakhir dipakai)
 *  /anime  /donghua        -> beranda
 *  /:source/schedule       -> jadwal
 *  /:source/search         -> pencarian
 *  /:source/detail/:id     -> detail judul
 *  /:source/watch/:id      -> player episode
 *  /watchlist /leaderboard /profile
 */
export type Route =
  | { name: 'home'; source: AnimeSource }
  | { name: 'schedule'; source: AnimeSource }
  | { name: 'search'; source: AnimeSource }
  | { name: 'detail'; source: AnimeSource; animeId: string }
  | { name: 'player'; source: AnimeSource; episodeId: string }
  | { name: 'leaderboard' }
  | { name: 'watchlist' }
  | { name: 'profile' };

const SOURCE_KEY = 'snyder:source';

export function isSource(v: string | undefined): v is AnimeSource {
  return v === 'anime' || v === 'donghua';
}

export function getStoredSource(): AnimeSource {
  try {
    const v = localStorage.getItem(SOURCE_KEY) || undefined;
    return isSource(v) ? v : 'anime';
  } catch {
    return 'anime';
  }
}

export function storeSource(source: AnimeSource) {
  try {
    localStorage.setItem(SOURCE_KEY, source);
  } catch {
    /* abaikan (mode private / storage penuh) */
  }
}

export function parseRoute(pathname: string): Route | null {
  const seg = pathname
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });

  if (seg.length === 1) {
    if (isSource(seg[0])) return { name: 'home', source: seg[0] };
    if (seg[0] === 'leaderboard') return { name: 'leaderboard' };
    if (seg[0] === 'watchlist') return { name: 'watchlist' };
    if (seg[0] === 'profile') return { name: 'profile' };
    return null;
  }

  if (isSource(seg[0])) {
    const source = seg[0];
    if (seg.length === 2 && seg[1] === 'schedule') return { name: 'schedule', source };
    if (seg.length === 2 && seg[1] === 'search') return { name: 'search', source };
    if (seg.length === 3 && seg[1] === 'detail') {
      return { name: 'detail', source, animeId: seg[2] };
    }
    if (seg.length === 3 && seg[1] === 'watch') {
      return { name: 'player', source, episodeId: seg[2] };
    }
  }

  return null;
}

export function buildPath(route: Route): string {
  switch (route.name) {
    case 'home':
      return `/${route.source}`;
    case 'schedule':
      return `/${route.source}/schedule`;
    case 'search':
      return `/${route.source}/search`;
    case 'detail':
      return `/${route.source}/detail/${encodeURIComponent(route.animeId)}`;
    case 'player':
      return `/${route.source}/watch/${encodeURIComponent(route.episodeId)}`;
    default:
      return `/${route.name}`;
  }
}

const NAV_EVENT = 'app:navigate';

export interface NavigateOptions {
  replace?: boolean;
  state?: Record<string, unknown>;
}

export function navigate(path: string, opts: NavigateOptions = {}) {
  const state = { app: true, ...(opts.state || {}) };
  if (opts.replace) {
    window.history.replaceState(state, '', path);
  } else {
    window.history.pushState(state, '', path);
  }
  window.dispatchEvent(new Event(NAV_EVENT));
}

export function useLocation() {
  const read = () => ({
    pathname: window.location.pathname,
    state: (window.history.state || {}) as Record<string, any>,
  });
  const [loc, setLoc] = useState(read);

  useEffect(() => {
    const onChange = () => setLoc(read());
    window.addEventListener('popstate', onChange);
    window.addEventListener(NAV_EVENT, onChange);
    return () => {
      window.removeEventListener('popstate', onChange);
      window.removeEventListener(NAV_EVENT, onChange);
    };
  }, []);

  return loc;
}
