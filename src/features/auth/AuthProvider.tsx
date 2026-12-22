import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo } from 'react';
import { AUTH_EXPIRED_EVENT, isApiError } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { userApi } from '@/lib/user-api';
import type { UserProfile } from '@/lib/user-types';

interface AuthContextValue {
  profile: UserProfile | null;
  /** true selama sesi awal masih diperiksa. */
  isLoading: boolean;
  /** true setelah pemeriksaan sesi awal selesai (login maupun belum). */
  isReady: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (email: string, username: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  setProfile: (profile: UserProfile | null) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: queryKeys.me,
    queryFn: () => userApi.me(),
    // 401 = belum login, bukan error yang perlu di-retry atau ditampilkan.
    retry: false,
    staleTime: 5 * 60_000,
  });

  const profile = meQuery.data ?? null;

  // Sesi kedaluwarsa saat request lain: bersihkan cache user supaya UI kembali
  // ke keadaan "belum login" tanpa melempar user ke halaman error.
  useEffect(() => {
    const onExpired = () => {
      queryClient.setQueryData(queryKeys.me, null);
      queryClient.removeQueries({ queryKey: ['user'] });
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [queryClient]);

  const setProfile = useCallback(
    (next: UserProfile | null) => {
      queryClient.setQueryData(queryKeys.me, next ?? undefined);
    },
    [queryClient]
  );

  const loginMutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      userApi.login(email, password),
    onSuccess: (user) => queryClient.setQueryData(queryKeys.me, user),
  });

  const registerMutation = useMutation({
    mutationFn: (input: { email: string; username: string; password: string }) =>
      userApi.register(input.email, input.username, input.password),
    onSuccess: (user) => queryClient.setQueryData(queryKeys.me, user),
  });

  const logoutMutation = useMutation({
    mutationFn: () => userApi.logout(),
    onSettled: () => {
      queryClient.setQueryData(queryKeys.me, null);
      queryClient.removeQueries({ queryKey: ['user'] });
    },
  });

  const login = useCallback(
    (email: string, password: string) => loginMutation.mutateAsync({ email, password }),
    [loginMutation]
  );

  const register = useCallback(
    (email: string, username: string, password: string) =>
      registerMutation.mutateAsync({ email, username, password }),
    [registerMutation]
  );

  const logout = useCallback(async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch (error) {
      // Sesi sudah tidak valid pun dianggap logout berhasil di sisi klien.
      if (!isApiError(error) || !error.isUnauthorized) throw error;
    }
  }, [logoutMutation]);

  const refreshProfile = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.me });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      profile,
      isLoading: meQuery.isPending,
      isReady: !meQuery.isPending,
      login,
      register,
      logout,
      setProfile,
      refreshProfile,
    }),
    [profile, meQuery.isPending, login, register, logout, setProfile, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>');
  return ctx;
}
