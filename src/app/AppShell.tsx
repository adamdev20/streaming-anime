import { useRouterState } from '@tanstack/react-router';
import type React from 'react';
import { Suspense, useEffect, useState } from 'react';
import { type AnimeSource, storeSource } from '@/app/source';
import { Footer } from '@/components/layout/Footer';
import { Navbar } from '@/components/layout/Navbar';
import { AuthModal } from '@/features/auth/AuthModal';
import { useAuth } from '@/features/auth/AuthProvider';
import { AuthDialogContext } from '@/features/auth/useAuthDialog';

/**
 * Kerangka bersama: navbar, isi rute (Outlet), footer, dan modal auth.
 * Footer tidak ditampilkan di halaman player agar fokus menonton.
 */
export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { profile, isReady } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | null>(null);

  // Ingat katalog terakhir dari URL supaya "/" dan rute global tetap konsisten.
  const sourceFromPath = pathname.match(/^\/(anime|donghua)(?:\/|$)/)?.[1];
  useEffect(() => {
    if (sourceFromPath === 'anime' || sourceFromPath === 'donghua') {
      storeSource(sourceFromPath);
    }
  }, [sourceFromPath]);

  const isPlayer = /^\/(?:anime|donghua)\/watch\//.test(pathname);

  const openAuth = (reason?: string | null) => {
    setAuthReason(reason ?? null);
    setAuthOpen(true);
  };

  return (
    <div className="min-h-screen bg-page text-content">
      <Navbar
        source={(sourceFromPath as AnimeSource) || 'anime'}
        profile={profile}
        onOpenAuth={() => openAuth()}
      />

      <main>
        <AuthDialogContext.Provider value={{ openAuth }}>
          <Suspense fallback={<RouteFallback />}>{children}</Suspense>
        </AuthDialogContext.Provider>
      </main>

      {!isPlayer && <Footer />}

      <AuthModal
        isOpen={authOpen}
        reason={authReason}
        isAuthReady={isReady}
        onClose={() => {
          setAuthOpen(false);
          setAuthReason(null);
        }}
        onAuthenticated={() => {
          setAuthOpen(false);
          setAuthReason(null);
        }}
      />
    </div>
  );
};

function RouteFallback() {
  return (
    <div className="flex justify-center pt-32 text-muted">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
    </div>
  );
}
