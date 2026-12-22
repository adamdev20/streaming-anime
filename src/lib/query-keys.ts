/** Query key terpusat agar invalidasi cache tidak salah sasaran. */
export const queryKeys = {
  home: (source: string) => ['catalog', 'home', source] as const,
  schedule: (source: string) => ['catalog', 'schedule', source] as const,
  detail: (source: string, animeId: string) => ['catalog', 'detail', source, animeId] as const,
  search: (source: string, query: string) => ['catalog', 'search', source, query] as const,
  episode: (source: string, episodeId: string) => ['episode', source, episodeId] as const,

  me: ['user', 'me'] as const,
  watchlist: ['user', 'watchlist'] as const,
  watchlistStatus: (animeSlug: string) => ['user', 'watchlist', 'status', animeSlug] as const,
  history: ['user', 'history'] as const,
  historyForAnime: (animeSlug: string) => ['user', 'history', animeSlug] as const,
  claimedEpisodes: (animeSlug: string) => ['user', 'xp-claims', animeSlug] as const,
  customLists: ['user', 'lists'] as const,
  leaderboard: (mode: 'all' | 'weekly') => ['leaderboard', mode] as const,
  comments: (episodeSlug: string) => ['comments', episodeSlug] as const,
};
