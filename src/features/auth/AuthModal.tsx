import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Loader2, Lock, Mail, User, X } from '@/components/common/icons';
import { useAuth } from '@/features/auth/AuthProvider';
import { getApiErrorMessage } from '@/lib/api';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated?: () => void;
  reason?: string | null;
  isAuthReady?: boolean;
}

/**
 * Dialog masuk/daftar (email + password, auth D1 di Worker).
 * Escape menutup, fokus awal di input pertama, dan pesan error dari API
 * ditampilkan apa adanya (termasuk saran tunggu saat kena rate limit).
 */
export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
  reason,
  isAuthReady = true,
}) => {
  const { login, register } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      // Focus trap sederhana: Tab berputar di dalam dialog.
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'button, input, [href], textarea, select, [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    const raf = requestAnimationFrame(() => firstFieldRef.current?.focus());
    return () => {
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(raf);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      if (isSignUp) {
        await register(email, username.trim(), password);
        setInfoMsg('Akun berhasil dibuat dan kamu sudah masuk.');
        onAuthenticated?.();
      } else {
        await login(email, password);
        onAuthenticated?.();
        onClose();
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full rounded-md border border-hairline bg-surface-2 py-2.5 pl-10 pr-4 text-sm text-content placeholder:text-faint focus:border-brand focus:outline-none';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isSignUp ? 'Daftar akun' : 'Masuk akun'}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="fade-enter relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-lg border border-hairline bg-surface p-5 sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-md p-2 text-muted transition-colors hover:bg-surface-2 hover:text-content"
          aria-label="Tutup"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand">
            <span className="font-display text-lg font-extrabold text-white">S</span>
          </div>
          <h2 className="font-display text-xl font-bold text-content">
            {isSignUp ? 'Gabung ke SnyderStream' : 'Selamat Datang Kembali'}
          </h2>
          <p className="mt-1 text-xs text-muted">
            Simpan riwayat nonton, kumpulkan XP, dan naik ke puncak Leaderboard.
          </p>
          {reason && (
            <p className="mt-3 rounded-md border border-brand/40 bg-brand-soft px-3 py-1.5 text-[11px] font-semibold text-brand">
              {reason}
            </p>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-md border border-brand/40 bg-brand-soft p-3 text-xs text-content"
          >
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="mb-4 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {infoMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isSignUp && (
            <div className="relative">
              <User className="absolute left-3.5 top-3.5 h-4 w-4 text-faint" />
              <input
                ref={isSignUp ? firstFieldRef : undefined}
                type="text"
                required
                minLength={3}
                maxLength={20}
                pattern="[A-Za-z0-9_]{3,20}"
                title="3-20 karakter: huruf, angka, dan garis bawah"
                placeholder="Username unik (misal: shadow_monarch)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className={inputClass}
              />
            </div>
          )}

          <div className="relative">
            <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-faint" />
            <input
              ref={!isSignUp ? firstFieldRef : undefined}
              type="email"
              required
              placeholder="Alamat email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className={inputClass}
            />
          </div>

          <div className="relative">
            <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-faint" />
            <input
              type="password"
              required
              minLength={isSignUp ? 8 : 1}
              maxLength={200}
              placeholder={isSignUp ? 'Password (minimal 8 karakter)' : 'Password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            disabled={loading || !isAuthReady}
            className="btn btn-primary h-11 w-full text-sm"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isSignUp ? 'Buat Akun Sekarang' : 'Masuk'}</span>
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-muted">
          {isSignUp ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className="font-semibold text-brand hover:text-brand-hover"
          >
            {isSignUp ? 'Masuk di sini' : 'Daftar gratis'}
          </button>
        </p>
      </div>
    </div>
  );
};
