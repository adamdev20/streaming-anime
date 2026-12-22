import { createContext, useContext } from 'react';

/**
 * Akses ke dialog auth dari mana pun di bawah AppShell.
 * Di luar provider (mis. saat tes) panggilan openAuth menjadi no-op.
 */
export interface AuthDialogValue {
  openAuth: (reason?: string | null) => void;
}

export const AuthDialogContext = createContext<AuthDialogValue | null>(null);

export function useAuthDialog(): AuthDialogValue {
  return useContext(AuthDialogContext) ?? { openAuth: () => undefined };
}
