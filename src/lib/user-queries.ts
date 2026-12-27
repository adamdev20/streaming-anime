import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { queryKeys } from '@/lib/query-keys';
import { userApi } from '@/lib/user-api';
import type { MediaRefInput, UserProfile, WatchProgressInput } from '@/lib/user-types';

export function useWatchlist(enabled = true) {
  return useQuery({
    queryKey: queryKeys.watchlist,
    queryFn: () => userApi.getWatchlist(),
    enabled,
  });
}

export function useWatchlistStatus(animeSlug: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.watchlistStatus(animeSlug),
    queryFn: () => userApi.isInWatchlist(animeSlug),
    enabled: enabled && Boolean(animeSlug),
  });
}

export function useToggleWatchlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (item: MediaRefInput) => userApi.toggleWatchlist(item),
    onSuccess: (inList, item) => {
      queryClient.setQueryData(queryKeys.watchlistStatus(item.animeId), inList);
      queryClient.invalidateQueries({ queryKey: queryKeys.watchlist });
    },
  });
}

export function useWatchHistory(enabled = true) {
  return useQuery({
    queryKey: queryKeys.history,
    queryFn: () => userApi.getWatchHistory(),
    enabled,
  });
}

export function useHistoryForAnime(animeSlug: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.historyForAnime(animeSlug),
    queryFn: () => userApi.getHistoryForAnime(animeSlug),
    enabled: enabled && Boolean(animeSlug),
  });
}

export function useSaveWatchProgress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: WatchProgressInput) => userApi.saveWatchProgress(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.history });
    },
  });
}

export function useClaimedEpisodes(animeSlug: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.claimedEpisodes(animeSlug),
    queryFn: () => userApi.getClaimedEpisodes(animeSlug),
    enabled: enabled && Boolean(animeSlug),
  });
}

export function useCustomLists(enabled = true) {
  return useQuery({
    queryKey: queryKeys.customLists,
    queryFn: () => userApi.getCustomLists(),
    enabled,
  });
}

export function useCreateCustomList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ title, description }: { title: string; description?: string }) =>
      userApi.createCustomList(title, description),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.customLists }),
  });
}

export function useDeleteCustomList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (listId: string) => userApi.deleteCustomList(listId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.customLists }),
  });
}

export function useAddToCustomList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, item }: { listId: string; item: MediaRefInput }) =>
      userApi.addToCustomList(listId, item),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.customLists }),
  });
}

/**
 * Klaim XP episode. Setelah sukses, profil di-refresh karena XP/level/streak
 * berubah di server.
 */
export function useClaimEpisodeXp() {
  const queryClient = useQueryClient();
  const { setProfile } = useAuth();
  return useMutation({
    mutationFn: ({ animeSlug, episodeSlug }: { animeSlug: string; episodeSlug: string }) =>
      userApi.claimEpisodeXp(animeSlug, episodeSlug),
    onSuccess: async (result, { animeSlug }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.claimedEpisodes(animeSlug) });
      if (!result.claimed) return;
      const fresh: UserProfile = await userApi.me();
      setProfile(fresh);
      queryClient.setQueryData(queryKeys.me, fresh);
    },
  });
}

/** Ubah username/avatar; hasilnya langsung menggantikan profil di cache. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { setProfile } = useAuth();
  return useMutation({
    mutationFn: (input: { username?: string; avatar_url?: string }) => userApi.updateProfile(input),
    onSuccess: (user) => {
      setProfile(user);
      queryClient.setQueryData(queryKeys.me, user);
    },
  });
}

export function useComments(episodeSlug: string) {
  return useQuery({
    queryKey: queryKeys.comments(episodeSlug),
    queryFn: () => userApi.getComments(episodeSlug),
    enabled: Boolean(episodeSlug),
  });
}

export function usePostComment(episodeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ content, isSpoiler }: { content: string; isSpoiler: boolean }) =>
      userApi.postComment(episodeSlug, content, isSpoiler),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.comments(episodeSlug) }),
  });
}

export function useDeleteComment(episodeSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => userApi.deleteComment(commentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.comments(episodeSlug) }),
  });
}

export function useLeaderboard(mode: 'all' | 'weekly') {
  return useQuery({
    queryKey: queryKeys.leaderboard(mode),
    queryFn: () => userApi.getLeaderboard(mode),
    staleTime: 60_000,
  });
}
