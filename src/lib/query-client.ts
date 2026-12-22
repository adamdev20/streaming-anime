import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api';

/** Satu QueryClient untuk seluruh app (cache katalog, user, komentar, dll). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof ApiError) {
          // 4xx selain 429 tidak akan sembuh dengan retry.
          if (error.status >= 400 && error.status < 500 && error.status !== 429) {
            return false;
          }
        }
        return failureCount < 2;
      },
    },
    mutations: { retry: false },
  },
});
