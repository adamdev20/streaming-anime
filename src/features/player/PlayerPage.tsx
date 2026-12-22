import { useNavigate } from '@tanstack/react-router';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Lightbulb,
  ListVideo,
  RefreshCw,
  Send,
  Server,
  Shield,
  ShieldOff,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnimeSource } from '@/app/source';
import { StaleBadge } from '@/components/common/StaleBadge';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAuthDialog } from '@/features/auth/useAuthDialog';
import { getApiErrorMessage } from '@/lib/api';
import { useDetail, useEpisode } from '@/lib/catalog-queries';
import {
  useClaimEpisodeXp,
  useComments,
  useDeleteComment,
  usePostComment,
  useSaveWatchProgress,
} from '@/lib/user-queries';
import { getRankTier, resolveAvatarSrc } from '@/lib/user-types';
import {
  animeApi,
  getFriendlyErrorMessage,
  getStreamHostname,
  isFragileStreamUrl,
  rankStreamServers,
  type StreamServer,
  toProxyUrl,
} from '@/services/animeApi';
import { saveLocalWatchEntry } from '@/services/localHistory';
import { SNYDER_API_BASE_URL } from '@/services/streamClient';
import { seriesTitle } from '@/utils/title';

/**
 * Host yang aman/terdaftar di allowlist /proxy API. Embed pihak ketiga lain
 * (mis. mega.nz, abyssplayer, dailymotion) dimuat langsung agar tidak kena 403.
 */
/**
 * Host yang aman/terdaftar di allowlist /proxy API dan memang butuh proxy
 * (mis. mengirim X-Frame-Options/CSP). Embed yang bisa di-frame langsung
 * (mis. filedon.co) sengaja TIDAK diproxy: aset relatif di dalam HTML embed
 * akan salah resolve ke origin API dan player gagal jalan.
 */
const PROXY_EMBED_HOST_PATTERNS = [
  /(^|\.)otakudesu\.(?:show|cloud|best)$/i,
  /(^|\.)donghive\.vip$/i,
  /(^|\.)desustream\.(?:net|com)$/i,
  /(^|\.)cdn\.odcloud\.net$/i,
  /(^|\.)bp\.blogspot\.com$/i,
];

function resolveEmbedSrc(url: string): string {
  if (!url) return '';
  try {
    const normalized = url.startsWith('//') ? `https:${url}` : url;
    const hostname = new URL(normalized).hostname;
    if (PROXY_EMBED_HOST_PATTERNS.some((pattern) => pattern.test(hostname))) {
      return toProxyUrl(url);
    }
  } catch {
    // URL relatif/tidak valid: biarkan dipakai apa adanya.
  }
  return url;
}

interface PlayerPageProps {
  episodeId: string;
  animeTitle: string;
  posterUrl: string;
  source: AnimeSource;
}

export const PlayerPage: React.FC<PlayerPageProps> = ({
  episodeId,
  animeTitle,
  posterUrl,
  source,
}) => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { openAuth } = useAuthDialog();

  const episodeQuery = useEpisode(source, episodeId);
  const streamData = episodeQuery.data ?? null;

  const [streamUrl, setStreamUrl] = useState('');
  const [activeServerId, setActiveServerId] = useState('');
  const [switchingServer, setSwitchingServer] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [blockPopups, setBlockPopups] = useState(false);
  const [lightsOff, setLightsOff] = useState(false);
  const [showEpisodeDrawer, setShowEpisodeDrawer] = useState(false);
  const [episodeQuery_, setEpisodeQuery] = useState('');
  const [xpToast, setXpToast] = useState<string | null>(null);
  const [xpClaimed, setXpClaimed] = useState(false);
  const [playerLoaded, setPlayerLoaded] = useState(false);
  const [playerStalled, setPlayerStalled] = useState(false);

  // Comments state
  const [commentText, setCommentText] = useState('');
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const commentsQuery = useComments(episodeId);
  const postComment = usePostComment(episodeId);
  const deleteComment = useDeleteComment(episodeId);
  const claimXp = useClaimEpisodeXp();
  const saveProgress = useSaveWatchProgress();

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const switchRequest = useRef(0);
  const autoSkipped = useRef('');
  const autoSkipCount = useRef(0);

  const targetAnimeId = streamData?.animeId || episodeId.replace(/-episode-\d+.*$/i, '');
  const detailQuery = useDetail(source, targetAnimeId);

  const episodeTitle = streamData?.title || 'Episode';
  const effectiveAnimeTitle = seriesTitle(animeTitle || streamData?.title || 'Judul tanpa nama');
  const effectivePosterUrl = posterUrl || detailQuery.data?.poster || '';

  // Reset state player setiap episode berganti.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset hanya dipicu oleh pergantian episode.
  useEffect(() => {
    setXpClaimed(false);
    setStreamUrl('');
    setActiveServerId('');
    setServerError(null);
    setPlayerLoaded(false);
    setPlayerStalled(false);
    setRevealedSpoilers({});
    setCommentError(null);
  }, [episodeId]);

  // Terapkan hasil resolve stream dari server (Query) saat datang.
  useEffect(() => {
    if (!streamData) return;
    setStreamUrl(streamData.defaultStreamingUrl || '');
    setActiveServerId(streamData.defaultServerId || '');
    setServerError(
      !streamData.defaultStreamingUrl
        ? streamData.serverResolveError ||
            'Link stream tidak tersedia. Silakan pilih salah satu server/resolusi di bawah.'
        : streamData.serverResolveError || null
    );
  }, [streamData]);

  // Simpan riwayat lokal + server sekali per episode.
  const savedRef = useRef('');
  useEffect(() => {
    if (!streamData) return;
    const key = `${source}:${episodeId}`;
    if (savedRef.current === key) return;
    savedRef.current = key;

    saveLocalWatchEntry({
      source,
      animeId: targetAnimeId || '',
      animeTitle: effectiveAnimeTitle,
      posterUrl: effectivePosterUrl,
      episodeId,
      episodeTitle,
      episodeNumber: episodeTitle || undefined,
    });

    if (profile && targetAnimeId) {
      saveProgress.mutate({
        animeId: targetAnimeId,
        animeTitle: effectiveAnimeTitle,
        posterUrl: effectivePosterUrl,
        episodeId,
        episodeNumber: episodeTitle,
      });
    }
  }, [
    streamData,
    episodeId,
    targetAnimeId,
    effectiveAnimeTitle,
    effectivePosterUrl,
    episodeTitle,
    profile,
    saveProgress,
    source,
  ]);

  // Klaim XP otomatis setelah 45 detik menonton; timer dibersihkan saat unmount.
  useEffect(() => {
    if (!profile || !streamData || xpClaimed) return;
    const timer = setTimeout(() => {
      claimXp.mutate(
        { animeSlug: targetAnimeId, episodeSlug: episodeId },
        {
          onSuccess: (res) => {
            setXpClaimed(true);
            if (!res.claimed) return;
            if (toastTimer.current) clearTimeout(toastTimer.current);
            toastTimer.current = setTimeout(() => setXpToast(null), 5500);
            setXpToast(
              res.leveled_up
                ? `Selamat! Naik ke Level ${res.new_level} (+${res.xp_gained} XP)`
                : `+${res.xp_gained} XP didapat dari menonton episode ini!`
            );
          },
        }
      );
    }, 45000);
    return () => clearTimeout(timer);
  }, [profile, streamData, episodeId, xpClaimed, claimXp, targetAnimeId]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const usableServers = useMemo(
    () => rankStreamServers(streamData?.qualities || []).filter((s) => Boolean(s.serverId)),
    [streamData]
  );

  const drawerEpisodes = useMemo(() => {
    const list = detailQuery.data?.episodeList || [];
    const q = episodeQuery_.trim().toLowerCase();
    if (!q) return list;
    return list.filter((ep) => ep.title.toLowerCase().includes(q));
  }, [detailQuery.data, episodeQuery_]);

  const handleSwitchServer = useCallback(
    async (srv: StreamServer) => {
      const requestId = ++switchRequest.current;
      const servers = usableServers;
      const startIndex = servers.findIndex((s) => s.serverId === srv.serverId);
      const ordered =
        servers.length > 0
          ? [
              ...servers.slice(Math.max(0, startIndex)),
              ...servers.slice(0, Math.max(0, startIndex)),
            ]
          : [srv];

      setSwitchingServer(true);
      setServerError(null);
      setPlayerLoaded(false);
      let lastError: unknown = null;
      let resolved = false;

      for (const candidate of ordered) {
        if (switchRequest.current !== requestId) return; // server lain dipilih di tengah jalan
        setActiveServerId(candidate.serverId);
        try {
          const url = await animeApi.getServerEmbedUrl(
            candidate.serverId,
            streamData?.providerSource || source,
            candidate.directUrl,
            episodeId
          );
          if (switchRequest.current !== requestId) return;
          if (url) {
            setStreamUrl(url);
            resolved = true;
            lastError = null;
            break;
          }
        } catch (err) {
          lastError = err;
        }
      }

      if (switchRequest.current !== requestId) return;
      if (!resolved) {
        setServerError(
          lastError
            ? getFriendlyErrorMessage(lastError)
            : 'Server ini tidak mengembalikan link video. Coba server lain.'
        );
      }
      setSwitchingServer(false);
    },
    [usableServers, streamData, source, episodeId]
  );

  const handleNextServer = useCallback(() => {
    const servers = usableServers;
    if (servers.length === 0) return;
    const current = servers.findIndex((s) => s.serverId === activeServerId);
    const next = servers[(current + 1 + servers.length) % servers.length];
    void handleSwitchServer(next);
  }, [usableServers, activeServerId, handleSwitchServer]);

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError(null);
    if (!commentText.trim()) return;
    if (!profile) {
      openAuth('Masuk untuk ikut berdiskusi di episode ini');
      return;
    }
    try {
      await postComment.mutateAsync({ content: commentText.trim(), isSpoiler });
      setCommentText('');
      setIsSpoiler(false);
    } catch (err) {
      setCommentError(getApiErrorMessage(err));
    }
  };

  const navigateEpisode = useCallback(
    (nextEpisodeId: string) => {
      navigate({
        to: '/$source/watch/$episodeId',
        params: { source, episodeId: nextEpisodeId },
        search: { animeTitle: effectiveAnimeTitle, posterUrl: effectivePosterUrl },
      });
    },
    [navigate, source, effectiveAnimeTitle, effectivePosterUrl]
  );

  // Keyboard shortcut dasar di halaman watch.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const key = event.key.toLowerCase();
      if (key === 'arrowleft' && streamData?.prevEpisodeId) {
        event.preventDefault();
        navigateEpisode(streamData.prevEpisodeId);
      } else if (key === 'arrowright' && streamData?.nextEpisodeId) {
        event.preventDefault();
        navigateEpisode(streamData.nextEpisodeId);
      } else if (key === 's') {
        event.preventDefault();
        handleNextServer();
      } else if (key === 'l') {
        setLightsOff((prev) => !prev);
      } else if (key === 'e') {
        setShowEpisodeDrawer((prev) => !prev);
      } else if (key === 'escape') {
        setShowEpisodeDrawer(false);
        setLightsOff(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [streamData, handleNextServer, navigateEpisode]);

  const embedSrc = streamUrl ? resolveEmbedSrc(streamUrl) : '';

  // Preflight ringan untuk embed yang dimuat lewat proxy: bila host sumber mati
  // (mis. 5xx/timeout), iframe akan diam selamanya. Deteksi cepat lalu pindah
  // otomatis ke server berikutnya (maks. 5 percobaan agar tidak berputar).
  useEffect(() => {
    if (!embedSrc || playerLoaded || autoSkipped.current === embedSrc) return;
    if (autoSkipCount.current >= 5) return;
    if (!embedSrc.startsWith(`${SNYDER_API_BASE_URL}/proxy?`) && !embedSrc.startsWith('/proxy?')) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let closed = false;
    const skip = () => {
      if (closed || autoSkipped.current === embedSrc) return;
      autoSkipped.current = embedSrc;
      autoSkipCount.current += 1;
      handleNextServer();
    };
    fetch(embedSrc, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) skip();
      })
      .catch(skip)
      .finally(() => clearTimeout(timer));
    return () => {
      closed = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [embedSrc, playerLoaded, handleNextServer]);

  // Watchdog: bila iframe tidak selesai memuat dalam 15 detik, tampilkan
  // jalan keluar (buka tab baru / ganti server) alih-alih spinner selamanya.
  useEffect(() => {
    if (!embedSrc || playerLoaded) return;
    const timer = setTimeout(() => setPlayerStalled(true), 15000);
    return () => clearTimeout(timer);
  }, [embedSrc, playerLoaded]);

  const showFragileHostHint = Boolean(embedSrc) && isFragileStreamUrl(streamUrl);
  const loadingStream = episodeQuery.isPending;
  const streamError = episodeQuery.error
    ? getFriendlyErrorMessage(episodeQuery.error)
    : serverError;
  const comments = commentsQuery.data ?? [];

  const iconButton =
    'inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface-2 px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:bg-surface-3 hover:text-content disabled:opacity-40 sm:text-xs';

  return (
    <div className="min-h-screen bg-page pb-24 text-content lg:pb-16">
      <div className="mx-auto max-w-[1500px] px-3 pt-20 sm:px-6 sm:pt-24 lg:px-10">
        {streamData?.meta?.stale && (
          <div className="relative z-40 mb-3">
            <StaleBadge meta={streamData.meta} />
          </div>
        )}

        {lightsOff && (
          <button
            type="button"
            aria-label="Keluar dari mode bioskop"
            onClick={() => setLightsOff(false)}
            className="fixed inset-0 z-30 bg-black/95 transition-opacity"
          />
        )}

        {xpToast && (
          <div className="fixed bottom-24 right-3 z-50 flex max-w-[90vw] items-center gap-2.5 rounded-lg border border-brand/50 bg-surface px-4 py-3 shadow-xl lg:bottom-6 lg:right-6">
            <Sparkles className="h-5 w-5 shrink-0 text-brand" />
            <span className="text-xs font-semibold text-content sm:text-sm">{xpToast}</span>
          </div>
        )}

        {/* ===== Video frame ===== */}
        <div className="relative z-40 aspect-video overflow-hidden rounded-lg border border-hairline bg-black">
          {loadingStream ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3">
              <div className="h-10 w-10 animate-pulse rounded-full bg-surface-3" />
              <div className="h-3 w-44 max-w-[70%] animate-pulse rounded-full bg-surface-3" />
              <div className="h-2.5 w-28 animate-pulse rounded-full bg-surface-2" />
              <span className="sr-only">Memuat stream video...</span>
            </div>
          ) : switchingServer ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-white/70 sm:text-sm">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-brand border-t-transparent" />
              <span>Menghubungkan server...</span>
            </div>
          ) : embedSrc ? (
            <div className="relative h-full w-full">
              {!playerLoaded && !playerStalled && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black text-xs text-white/70 sm:text-sm">
                  <div className="h-7 w-7 animate-spin rounded-full border-2 border-brand border-t-transparent" />
                  <span>Memuat player...</span>
                </div>
              )}
              {!playerLoaded && playerStalled && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black px-5 text-center text-xs text-white/70 sm:text-sm">
                  <AlertCircle className="h-6 w-6 text-brand" />
                  <span>Player terlalu lama memuat. Server mungkin sedang bermasalah.</span>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button type="button" onClick={handleNextServer} className={iconButton}>
                      <Server className="h-3.5 w-3.5" /> Ganti Server
                    </button>
                    <a href={embedSrc} target="_blank" rel="noreferrer" className={iconButton}>
                      <ExternalLink className="h-3.5 w-3.5" /> Buka di tab baru
                    </a>
                  </div>
                </div>
              )}
              <iframe
                key={`${embedSrc}-${blockPopups ? 'shield' : 'open'}`}
                src={embedSrc}
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                referrerPolicy="no-referrer"
                onLoad={() => setPlayerLoaded(true)}
                {...(blockPopups
                  ? { sandbox: 'allow-scripts allow-same-origin allow-forms allow-presentation' }
                  : {})}
                className="h-full w-full border-0"
                title={streamData?.title || 'SnyderStream Player'}
              />
            </div>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-5 text-center text-xs text-white/70 sm:text-sm">
              <AlertCircle className="h-6 w-6 text-brand" />
              <span>{streamError || 'Stream video belum tersedia.'}</span>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button type="button" onClick={() => episodeQuery.refetch()} className={iconButton}>
                  <RefreshCw className="h-3.5 w-3.5" /> Coba lagi
                </button>
                {usableServers.length > 0 && (
                  <button type="button" onClick={handleNextServer} className={iconButton}>
                    <Server className="h-3.5 w-3.5" /> Ganti Server
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {streamError && embedSrc && (
          <div className="relative z-40 mt-2.5 flex items-center gap-2 rounded-md border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-amber-200 sm:text-xs">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{streamError}</span>
          </div>
        )}

        {showFragileHostHint && (
          <div className="relative z-40 mt-2.5 flex items-center gap-2 rounded-md border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-amber-200 sm:text-xs">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              Server ini memakai host yang sering gagal ({getStreamHostname(streamUrl)}). Jika video
              tidak muncul, pilih server lain atau klik Ganti Server.
            </span>
          </div>
        )}

        {embedSrc && (
          <div className="relative z-40 mt-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px] text-muted sm:text-xs">
            <button
              type="button"
              onClick={() => setBlockPopups((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 transition-colors ${
                blockPopups
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-hairline bg-surface-2 text-muted hover:text-content'
              }`}
            >
              {blockPopups ? (
                <>
                  <Shield className="h-3.5 w-3.5 shrink-0" />
                  <span>Anti-Popup: Aktif</span>
                </>
              ) : (
                <>
                  <ShieldOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>Anti-Popup: Nonaktif</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleNextServer}
              disabled={switchingServer || usableServers.length === 0}
              className={iconButton}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${switchingServer ? 'animate-spin' : ''}`} />
              <span>Ganti Server</span>
            </button>

            <a
              href={embedSrc}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 py-1 font-medium text-brand hover:text-brand-hover"
            >
              <span>Buka di tab baru</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          </div>
        )}

        {embedSrc && blockPopups && (
          <p className="relative z-40 mt-2 text-[11px] text-amber-300/80">
            Mode Anti-Popup aktif. Sebagian player pihak ketiga menolak berjalan di dalam sandbox,
            jadi nonaktifkan Anti-Popup jika video tidak muncul.
          </p>
        )}

        {/* ===== Judul + aksi ===== */}
        <div className="relative z-40 mt-3 flex flex-col justify-between gap-3.5 rounded-lg border border-hairline bg-surface p-3.5 sm:p-4 lg:flex-row lg:items-center">
          <div className="min-w-0">
            {loadingStream ? (
              <div className="space-y-2">
                <div className="h-4 w-52 max-w-full animate-pulse rounded-full bg-white/10" />
                <div className="h-2.5 w-32 animate-pulse rounded-full bg-white/5" />
              </div>
            ) : (
              <>
                <h1 className="line-clamp-2 font-display text-sm font-bold leading-snug text-content sm:text-base md:text-lg">
                  {episodeTitle}
                </h1>
                <p className="mt-0.5 truncate text-xs text-muted">
                  {animeTitle || effectiveAnimeTitle}
                </p>
                <p className="mt-1 hidden text-[10px] text-faint lg:block">
                  Shortcut: ←/→ episode • S ganti server • L mode bioskop • E daftar episode
                </p>
              </>
            )}
          </div>

          <div className="player-actions">
            <button
              type="button"
              disabled={!streamData?.prevEpisodeId}
              onClick={() => streamData?.prevEpisodeId && navigateEpisode(streamData.prevEpisodeId)}
              className="btn btn-secondary h-9 px-3 text-xs"
            >
              <ChevronLeft className="h-4 w-4" /> Sebelumnya
            </button>

            <button
              type="button"
              onClick={() => setShowEpisodeDrawer(true)}
              className="btn btn-secondary h-9 px-3 text-xs"
            >
              <ListVideo className="h-3.5 w-3.5 text-brand" />
              <span>Episode</span>
            </button>

            <button
              type="button"
              onClick={() => setLightsOff(!lightsOff)}
              className={`btn h-9 border px-3 text-xs ${
                lightsOff
                  ? 'border-brand bg-brand text-white'
                  : 'border-hairline bg-surface-2 text-content hover:bg-surface-3'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>{lightsOff ? 'Nyalakan lampu' : 'Mode bioskop'}</span>
            </button>

            {usableServers.length > 0 && (
              <button
                type="button"
                onClick={handleNextServer}
                disabled={switchingServer}
                className="btn btn-secondary h-9 px-3 text-xs"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-brand ${switchingServer ? 'animate-spin' : ''}`}
                />
                <span>Ganti Server</span>
              </button>
            )}

            {profile && (
              <button
                type="button"
                onClick={() =>
                  claimXp.mutate(
                    { animeSlug: targetAnimeId, episodeSlug: episodeId },
                    {
                      onSuccess: (res) => {
                        setXpClaimed(true);
                        if (res.claimed) {
                          setXpToast(
                            res.leveled_up
                              ? `Selamat! Naik ke Level ${res.new_level} (+${res.xp_gained} XP)`
                              : `+${res.xp_gained} XP didapat dari menonton episode ini!`
                          );
                        }
                      },
                    }
                  )
                }
                disabled={xpClaimed || claimXp.isPending}
                className="btn h-9 border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{xpClaimed ? 'XP Diklaim' : 'Klaim XP'}</span>
              </button>
            )}

            <button
              type="button"
              disabled={!streamData?.nextEpisodeId}
              onClick={() => streamData?.nextEpisodeId && navigateEpisode(streamData.nextEpisodeId)}
              className="btn btn-primary h-9 px-3.5 text-xs"
            >
              Berikutnya <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ===== Server & resolusi ===== */}
        {streamData && streamData.qualities.length > 0 && (
          <div className="mt-4 space-y-3 rounded-lg border border-hairline bg-surface p-3.5 sm:p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted sm:text-xs">
              <Server className="h-4 w-4 text-brand" />
              <span>Pilih Resolusi &amp; Server Streaming</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {streamData.qualities.map((q) => (
                <div key={q.title} className="rounded-md border border-hairline bg-surface-2 p-3">
                  <span className="text-xs font-bold text-brand">{q.title}</span>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {q.serverList.map((srv) => (
                      <button
                        key={srv.serverId}
                        type="button"
                        onClick={() => handleSwitchServer(srv)}
                        className={`rounded px-2.5 py-1.5 text-xs transition-colors ${
                          activeServerId === srv.serverId
                            ? 'bg-brand font-semibold text-white'
                            : 'bg-surface-3 text-muted hover:text-content'
                        }`}
                      >
                        {srv.title}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ===== Diskusi ===== */}
        <div className="mt-5 rounded-lg border border-hairline bg-surface p-4 sm:p-5">
          <h2 className="mb-4 font-display text-sm font-bold text-content">
            Diskusi Episode ({comments.length})
          </h2>

          {profile ? (
            <form onSubmit={handlePostComment} className="mb-6 space-y-3">
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Tulis pendapatmu tentang episode ini..."
                rows={2}
                maxLength={500}
                className="w-full rounded-md border border-hairline bg-surface-2 p-3 text-xs text-content placeholder:text-faint focus:border-brand focus:outline-none sm:text-sm"
              />
              {commentError && (
                <p role="alert" className="text-[11px] text-brand">
                  {commentError}
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={isSpoiler}
                    onChange={(e) => setIsSpoiler(e.target.checked)}
                    className="rounded accent-[#e50914]"
                  />
                  <span>Tandai sebagai Spoiler</span>
                </label>
                <button
                  type="submit"
                  disabled={postComment.isPending || !commentText.trim()}
                  className="btn btn-primary h-9 px-4 text-xs"
                >
                  <Send className="h-3.5 w-3.5" /> Kirim
                </button>
              </div>
            </form>
          ) : (
            <p className="mb-4 text-xs text-muted">
              <button
                type="button"
                onClick={() => openAuth('Masuk untuk ikut berdiskusi di episode ini')}
                className="font-semibold text-brand hover:text-brand-hover"
              >
                Masuk
              </button>{' '}
              ke akunmu untuk ikut berdiskusi dan mengumpulkan XP.
            </p>
          )}

          {commentsQuery.error && (
            <p className="mb-3 text-xs text-brand">{getApiErrorMessage(commentsQuery.error)}</p>
          )}

          <div className="space-y-3">
            {comments.map((c) => {
              const tier = getRankTier(c.level || 1);
              const isHidden = Boolean(c.is_spoiler) && !revealedSpoilers[c.id];
              const isMine = profile?.username === c.username;
              return (
                <div key={c.id} className="flex gap-3 border-b border-hairline pb-3 last:border-0">
                  <img
                    src={resolveAvatarSrc(c.avatar_url)}
                    alt={c.username}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className={`h-8 w-8 shrink-0 rounded-full object-cover sm:h-9 sm:w-9 ${tier.ringClass}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="truncate text-xs font-bold text-content">{c.username}</span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] ${tier.badgeClass}`}
                      >
                        Lv.{c.level} • {tier.title}
                      </span>
                      {isMine && (
                        <button
                          type="button"
                          onClick={() => deleteComment.mutate(c.id)}
                          disabled={deleteComment.isPending}
                          aria-label="Hapus komentar saya"
                          className="ml-auto text-faint transition-colors hover:text-brand disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="relative mt-1.5">
                      <p
                        className={`whitespace-pre-line break-words text-xs text-content/90 transition sm:text-sm ${
                          isHidden ? 'select-none blur-md' : ''
                        }`}
                      >
                        {c.content}
                      </p>
                      {isHidden && (
                        <button
                          type="button"
                          onClick={() => setRevealedSpoilers({ ...revealedSpoilers, [c.id]: true })}
                          className="absolute inset-0 flex items-center justify-center gap-1.5 rounded bg-black/30 text-xs font-semibold text-amber-300"
                        >
                          <Eye className="h-3.5 w-3.5" /> Spoiler, klik untuk lihat
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {commentsQuery.isPending && (
              <div className="space-y-2">
                <div className="skeleton h-14" />
                <div className="skeleton h-14" />
              </div>
            )}
            {!commentsQuery.isPending && comments.length === 0 && (
              <p className="text-xs text-muted">Belum ada komentar. Jadilah yang pertama.</p>
            )}
          </div>
        </div>
      </div>

      {/* ===== Drawer episode ===== */}
      {showEpisodeDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/80">
          <div className="fade-enter flex h-[100dvh] w-[86vw] max-w-sm flex-col border-l border-hairline bg-surface p-5">
            <div className="flex items-center justify-between border-b border-hairline pb-4">
              <h3 className="text-sm font-bold text-content">Pilih Episode</h3>
              <button
                type="button"
                onClick={() => setShowEpisodeDrawer(false)}
                className="rounded-full bg-surface-2 p-2 text-muted transition-colors hover:text-content"
                aria-label="Tutup daftar episode"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4">
              <input
                type="text"
                value={episodeQuery_}
                onChange={(e) => setEpisodeQuery(e.target.value)}
                placeholder="Cari episode..."
                className="w-full rounded-md border border-hairline bg-surface-2 px-3 py-2 text-xs text-content placeholder:text-faint focus:border-brand focus:outline-none"
              />
            </div>
            <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {drawerEpisodes.map((ep) => (
                <button
                  key={ep.episodeId}
                  type="button"
                  onClick={() => {
                    setShowEpisodeDrawer(false);
                    navigateEpisode(ep.episodeId);
                  }}
                  className={`episode-cell w-full rounded-md px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    ep.episodeId === episodeId
                      ? 'bg-brand font-bold text-white'
                      : 'bg-surface-2 text-muted hover:text-content'
                  }`}
                >
                  {ep.title}
                </button>
              ))}
              {drawerEpisodes.length === 0 && (
                <p className="px-1 text-xs text-muted">Episode tidak ditemukan.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
