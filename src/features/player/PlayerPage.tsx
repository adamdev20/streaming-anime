import React, { useEffect, useMemo, useState } from 'react';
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
  X,
} from 'lucide-react';
import {
  AnimeDetail,
  AnimeSource,
  EpisodeStreamData,
  StreamServer,
  animeApi,
  getFriendlyErrorMessage,
  getStreamHostname,
  isFragileStreamUrl,
  rankStreamServers,
  toProxyUrl,
} from '@/services/animeApi';
import { UserProfile, getRankTier, userService } from '@/services/userService';
import { supabase } from '@/lib/supabase';
import { StaleBadge } from '@/components/common/StaleBadge';
import { saveLocalWatchEntry } from '@/services/localHistory';

/**
 * Host yang aman/terdaftar di allowlist /proxy API. Embed pihak ketiga lain
 * (mis. mega.nz, abyssplayer, dailymotion) dimuat langsung agar tidak kena 403.
 */
const PROXY_EMBED_HOST_PATTERNS = [
  /(^|\.)otakudesu\.(?:show|cloud|best)$/i,
  /(^|\.)donghive\.vip$/i,
  /(^|\.)desustream\.net$/i,
  /(^|\.)filedon\.co$/i,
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
  profile: UserProfile | null;
  onSelectEpisode: (epId: string) => void;
  onProfileUpdated: (updated: UserProfile) => void;
}

interface CommentItem {
  id: string;
  content: string;
  is_spoiler: boolean;
  created_at: string;
  profiles: {
    username: string;
    avatar_url: string;
    level: number;
  };
}

export const PlayerPage: React.FC<PlayerPageProps> = ({
  episodeId,
  animeTitle,
  posterUrl,
  source,
  profile,
  onSelectEpisode,
  onProfileUpdated,
}) => {
  const [streamData, setStreamData] = useState<EpisodeStreamData | null>(null);
  const [animeDetail, setAnimeDetail] = useState<AnimeDetail | null>(null);
  const [streamUrl, setStreamUrl] = useState<string>('');
  const [activeServerId, setActiveServerId] = useState<string>('');
  const [loadingStream, setLoadingStream] = useState<boolean>(true);
  const [switchingServer, setSwitchingServer] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [blockPopups, setBlockPopups] = useState<boolean>(false);
  const [lightsOff, setLightsOff] = useState(false);
  const [showEpisodeDrawer, setShowEpisodeDrawer] = useState(false);
  const [episodeQuery, setEpisodeQuery] = useState('');
  const [xpToast, setXpToast] = useState<string | null>(null);
  const [xpClaimed, setXpClaimed] = useState(false);

  // Comments state
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    setXpClaimed(false);
    setLoadingStream(true);
    setStreamError(null);
    setStreamUrl('');
    setActiveServerId('');
    setStreamData(null);
    setAnimeDetail(null);

    async function loadEpisode() {
      try {
        const data = await animeApi.getEpisodeStream(episodeId, source);
        if (!active) return;

        setStreamData(data);
        setStreamUrl(data.defaultStreamingUrl || '');
        setActiveServerId(data.defaultServerId || '');

        if (!data.defaultStreamingUrl) {
          setStreamError(
            data.serverResolveError ||
              'Link stream tidak tersedia. Silakan pilih salah satu server/resolusi di bawah.'
          );
        } else if (data.serverResolveError) {
          setStreamError(data.serverResolveError);
        }

        const targetAnimeId =
          data.animeId || episodeId.replace(/-episode-\d+.*$/i, '');
        const effectiveAnimeTitle = animeTitle || data.title || 'Judul tanpa nama';

        if (targetAnimeId || episodeId) {
          saveLocalWatchEntry({
            source,
            animeId: targetAnimeId || '',
            animeTitle: effectiveAnimeTitle,
            posterUrl,
            episodeId,
            episodeTitle: data.title || 'Episode',
            episodeNumber: data.title || undefined,
          });
        }

        if (targetAnimeId) {
          animeApi
            .getAnimeDetail(targetAnimeId, data.providerSource || source)
            .then((det) => {
              if (active) setAnimeDetail(det);
            })
            .catch(() => {});
        }

        if (profile && targetAnimeId) {
          await userService
            .saveWatchProgress({
              userId: profile.id,
              animeId: targetAnimeId,
              animeTitle: effectiveAnimeTitle,
              posterUrl,
              episodeId,
              episodeNumber: data.title,
            })
            .catch(() => {});
        }
      } catch (err: unknown) {
        if (!active) return;
        setStreamError(
          getFriendlyErrorMessage(err) ||
            'Gagal memuat video episode ini. Coba ganti server atau episode lain.'
        );
      } finally {
        if (active) setLoadingStream(false);
      }
    }

    loadEpisode();
    loadComments();
    return () => {
      active = false;
    };
  }, [episodeId, source, reloadKey]);

  const triggerXpClaim = async () => {
    if (!profile || !streamData || xpClaimed) return;
    try {
      const targetAnimeId =
        streamData.animeId || episodeId.replace(/-episode-\d+.*$/i, '');
      const res = await userService.claimEpisodeXp(targetAnimeId, episodeId);
      setXpClaimed(true);
      if (res.claimed) {
        const freshProfile = await userService.getProfile(profile.id);
        if (freshProfile) onProfileUpdated(freshProfile);
        setXpToast(
          res.leveled_up
            ? `Selamat! Naik ke Level ${res.new_level} (+${res.xp_gained} XP)`
            : `+${res.xp_gained} XP didapat dari menonton episode ini!`
        );
        setTimeout(() => setXpToast(null), 5500);
      }
    } catch {
      // Ignore if already claimed
    }
  };

  useEffect(() => {
    if (!profile || !streamData) return;
    const timer = setTimeout(() => {
      triggerXpClaim();
    }, 45000);
    return () => clearTimeout(timer);
  }, [profile, streamData, episodeId]);

  const usableServers = useMemo(
    () => rankStreamServers(streamData?.qualities || []).filter((s) => Boolean(s.serverId)),
    [streamData]
  );

  const drawerEpisodes = useMemo(() => {
    const list = animeDetail?.episodeList || [];
    const q = episodeQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((ep) => ep.title.toLowerCase().includes(q));
  }, [animeDetail, episodeQuery]);

  const handleSwitchServer = async (srv: StreamServer) => {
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
    setStreamError(null);
    let lastError: unknown = null;
    let resolved = false;

    // Coba server yang dipilih, lalu otomatis fallback ke server berikutnya.
    for (const candidate of ordered) {
      setActiveServerId(candidate.serverId);
      try {
        const url = await animeApi.getServerEmbedUrl(
          candidate.serverId,
          streamData?.providerSource || source,
          candidate.directUrl
        );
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

    if (!resolved) {
      setStreamError(
        lastError
          ? getFriendlyErrorMessage(lastError)
          : 'Server ini tidak mengembalikan link video. Coba server lain.'
      );
    }
    setSwitchingServer(false);
  };

  const handleNextServer = () => {
    const servers = usableServers;
    if (servers.length === 0) return;
    const current = servers.findIndex((s) => s.serverId === activeServerId);
    const next = servers[(current + 1 + servers.length) % servers.length];
    void handleSwitchServer(next);
  };

  const loadComments = async () => {
    try {
      const { data, error } = await supabase
        .from('episode_comments')
        .select('id, content, is_spoiler, created_at, profiles(username, avatar_url, level)')
        .eq('episode_slug', episodeId)
        .order('created_at', { ascending: false });
      if (!error && data) setComments(data as unknown as CommentItem[]);
    } catch {
      // Komentar gagal dimuat tidak boleh mengganggu pemutaran video.
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !commentText.trim()) return;
    await supabase.from('episode_comments').insert({
      user_id: profile.id,
      episode_slug: episodeId,
      content: commentText.trim(),
      is_spoiler: isSpoiler,
    });
    setCommentText('');
    setIsSpoiler(false);
    loadComments();
  };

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
        onSelectEpisode(streamData.prevEpisodeId);
      } else if (key === 'arrowright' && streamData?.nextEpisodeId) {
        event.preventDefault();
        onSelectEpisode(streamData.nextEpisodeId);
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
  }, [streamData, activeServerId, source, onSelectEpisode]);

  const embedSrc = streamUrl ? resolveEmbedSrc(streamUrl) : '';
  const showFragileHostHint = Boolean(embedSrc) && isFragileStreamUrl(streamUrl);

  return (
    <div className="pt-20 sm:pt-24 pb-28 lg:pb-20 px-3 sm:px-4 max-w-7xl mx-auto relative">
      {streamData?.meta?.stale && (
        <div className="relative z-40 mb-3">
          <StaleBadge meta={streamData.meta} />
        </div>
      )}

      {/* Lights-Off Cinema Overlay */}
      {lightsOff && (
        <div
          onClick={() => setLightsOff(false)}
          className="fixed inset-0 bg-black/90 z-30 transition-opacity"
        />
      )}

      {/* Level-Up / XP Glass Toast */}
      {xpToast && (
        <div className="fixed bottom-24 lg:bottom-6 right-3 sm:right-6 z-50 panel-float px-4 py-3 rounded-2xl flex items-center gap-2.5 border-brand/60 animate-bounce max-w-[90vw]">
          <Sparkles className="w-5 h-5 text-brand shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-white">{xpToast}</span>
        </div>
      )}

      {/* Video Player Frame */}
      <div className="relative z-40 rounded-[20px] sm:rounded-[26px] overflow-hidden panel aspect-video bg-black">
        {loadingStream ? (
          <div className="w-full h-full p-5 sm:p-8 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-900 to-black animate-pulse">
            <div className="w-12 h-12 rounded-full bg-white/10" />
            <div className="h-3 w-44 max-w-[70%] rounded-full bg-white/10" />
            <div className="h-2.5 w-28 rounded-full bg-white/5" />
            <span className="sr-only">Memuat stream video...</span>
          </div>
        ) : switchingServer ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300 text-xs sm:text-sm">
            <div className="w-7 h-7 border-2 border-brand border-t-transparent rounded-full animate-spin" />
            <span>Menghubungkan server...</span>
          </div>
        ) : embedSrc ? (
          <iframe
            key={`${embedSrc}-${blockPopups ? 'shield' : 'open'}`}
            src={embedSrc}
            allowFullScreen
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            referrerPolicy="no-referrer"
            {...(blockPopups
              ? {
                  sandbox:
                    'allow-scripts allow-same-origin allow-forms allow-presentation',
                }
              : {})}
            className="w-full h-full border-0"
            title={streamData?.title || 'SnyderStream Player'}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-5 text-center text-slate-300 text-xs sm:text-sm">
            <AlertCircle className="w-6 h-6 text-brand" />
            <span>{streamError || 'Stream video belum tersedia.'}</span>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setReloadKey((prev) => prev + 1)}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Coba lagi
              </button>
              {usableServers.length > 0 && (
                <button
                  type="button"
                  onClick={handleNextServer}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                >
                  <Server className="w-3.5 h-3.5" /> Ganti Server
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {streamError && embedSrc && (
        <div className="relative z-40 mt-2.5 panel rounded-xl px-3.5 py-2.5 border-amber-400/30 flex items-center gap-2 text-[11px] sm:text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{streamError}</span>
        </div>
      )}

      {showFragileHostHint && (
        <div className="relative z-40 mt-2.5 panel rounded-xl px-3.5 py-2.5 border-amber-400/30 flex items-center gap-2 text-[11px] sm:text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            Server ini memakai host yang sering gagal ({getStreamHostname(streamUrl)}). Jika video
            tidak muncul, pilih server lain atau klik Ganti Server.
          </span>
        </div>
      )}

      {/* Helper Bar: Anti-Popup Toggle & Direct Link */}
      {embedSrc && (
        <div className="relative z-40 mt-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px] sm:text-xs text-muted">
          <button
            type="button"
            onClick={() => setBlockPopups((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition ${
              blockPopups
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {blockPopups ? (
              <>
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Anti-Popup: Aktif</span>
              </>
            ) : (
              <>
                <ShieldOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Anti-Popup: Nonaktif</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleNextServer}
            disabled={switchingServer || usableServers.length === 0}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border bg-white/5 border-white/10 text-slate-300 disabled:opacity-40"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${switchingServer ? 'animate-spin' : ''}`}
            />
            <span>Ganti Server</span>
          </button>

          <a
            href={embedSrc}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-brand hover:underline font-medium py-1"
          >
            <span>Buka di tab baru</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>
      )}

      {embedSrc && blockPopups && (
        <p className="relative z-40 mt-2 text-[11px] text-amber-300/80">
          Mode Anti-Popup aktif. Sebagian player pihak ketiga menolak berjalan di dalam
          sandbox—nonaktifkan Anti-Popup jika video tidak muncul.
        </p>
      )}

      {/* Floating Glass Control Dock */}
      <div className="relative z-40 mt-3 panel rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="min-w-0">
          {loadingStream ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-4 w-52 max-w-full rounded-full bg-white/10" />
              <div className="h-2.5 w-32 rounded-full bg-white/5" />
            </div>
          ) : (
            <>
              <h1 className="text-sm sm:text-base md:text-lg font-display font-bold text-white leading-snug line-clamp-2">
                {streamData?.title || 'Episode'}
              </h1>
              <p className="text-xs text-muted truncate mt-0.5">{animeTitle}</p>
              <p className="hidden lg:block text-[10px] text-muted mt-1">
                Shortcut: ←/→ episode • S ganti server • L mode bioskop • E daftar episode
              </p>
            </>
          )}
        </div>

        <div className="player-actions">
          <button
            disabled={!streamData?.prevEpisodeId}
            onClick={() => streamData?.prevEpisodeId && onSelectEpisode(streamData.prevEpisodeId)}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-40 text-xs font-medium flex items-center gap-1 min-h-[38px]"
          >
            <ChevronLeft className="w-4 h-4" /> Sebelumnya
          </button>

          <button
            onClick={() => setShowEpisodeDrawer(true)}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-medium flex items-center gap-1.5 min-h-[38px]"
          >
            <ListVideo className="w-3.5 h-3.5 text-brand" />
            <span>Episode</span>
          </button>

          <button
            onClick={() => setLightsOff(!lightsOff)}
            className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition min-h-[38px] ${
              lightsOff
                ? 'bg-brand text-ink border-brand'
                : 'bg-white/5 text-slate-200 border-white/10 hover:bg-white/15'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>{lightsOff ? 'Nyalakan lampu' : 'Mode bioskop'}</span>
          </button>

          {usableServers.length > 0 && (
            <button
              onClick={handleNextServer}
              disabled={switchingServer}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 disabled:opacity-40 text-xs font-medium flex items-center gap-1.5 min-h-[38px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-brand ${switchingServer ? 'animate-spin' : ''}`} />
              <span>Ganti Server</span>
            </button>
          )}

          {profile && (
            <button
              onClick={triggerXpClaim}
              disabled={xpClaimed}
              className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 disabled:opacity-60 text-xs font-semibold text-emerald-300 flex items-center gap-1.5 min-h-[38px]"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{xpClaimed ? 'XP Diklaim' : '+50 XP'}</span>
            </button>
          )}

          <button
            disabled={!streamData?.nextEpisodeId}
            onClick={() => streamData?.nextEpisodeId && onSelectEpisode(streamData.nextEpisodeId)}
            className="px-3.5 py-2 rounded-xl btn-primary disabled:opacity-40 text-xs font-semibold  flex items-center gap-1 min-h-[38px]"
          >
            Berikutnya <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Multi-Server & Resolution Selector */}
      {streamData && streamData.qualities.length > 0 && (
        <div className="mt-4 panel rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-slate-300 uppercase tracking-wider">
            <Server className="w-4 h-4 text-brand" />
            <span>Pilih Resolusi & Server Streaming</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {streamData.qualities.map((q) => (
              <div key={q.title} className="bg-white/5 rounded-xl p-3 border border-white/10">
                <span className="text-xs font-bold text-brand">{q.title}</span>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {q.serverList.map((srv) => (
                    <button
                      key={srv.serverId}
                      onClick={() => handleSwitchServer(srv)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs transition ${
                        activeServerId === srv.serverId
                          ? 'bg-brand text-ink font-semibold'
                          : 'bg-white/10 hover:bg-white/20 text-slate-200'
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

      {/* Episode Comments with Spoiler Guard */}
      <div className="mt-5 sm:mt-6 panel rounded-2xl p-4 sm:p-5">
        <h2 className="text-sm font-display font-bold text-white mb-4">
          Diskusi Episode ({comments.length})
        </h2>

        {profile ? (
          <form onSubmit={handlePostComment} className="mb-6 space-y-3">
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Tulis pendapatmu tentang episode ini..."
              rows={2}
              className="w-full bg-white/5 border border-white/15 rounded-xl p-3 text-xs sm:text-sm text-white placeholder-slate-400 outline-none focus:border-brand"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSpoiler}
                  onChange={(e) => setIsSpoiler(e.target.checked)}
                  className="rounded accent-[#F47521]"
                />
                <span>Tandai sebagai Spoiler</span>
              </label>
              <button
                type="submit"
                className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold  flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Kirim
              </button>
            </div>
          </form>
        ) : (
          <p className="text-xs text-muted mb-4">
            Masuk ke akunmu untuk ikut berdiskusi dan mengumpulkan XP.
          </p>
        )}

        <div className="space-y-3">
          {comments.map((c) => {
            const tier = getRankTier(c.profiles?.level || 1);
            const isHidden = c.is_spoiler && !revealedSpoilers[c.id];
            return (
              <div
                key={c.id}
                className="bg-white/5 border border-white/10 rounded-xl p-3.5 flex gap-3"
              >
                <img
                  src={c.profiles?.avatar_url}
                  alt={c.profiles?.username}
                  loading="lazy"
                  decoding="async"
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover shrink-0 ${tier.ringClass}`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="text-xs font-bold text-white truncate">
                      {c.profiles?.username}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full border ${tier.badgeClass}`}
                    >
                      Lv.{c.profiles?.level} • {tier.title}
                    </span>
                  </div>
                  <div className="mt-1.5 relative">
                    <p
                      className={`text-xs sm:text-sm text-slate-200 transition break-words ${
                        isHidden ? 'blur-md select-none' : ''
                      }`}
                    >
                      {c.content}
                    </p>
                    {isHidden && (
                      <button
                        onClick={() =>
                          setRevealedSpoilers({ ...revealedSpoilers, [c.id]: true })
                        }
                        className="absolute inset-0 flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-300 bg-black/30 rounded-lg"
                      >
                        <Eye className="w-3.5 h-3.5" /> Klik untuk lihat Spoiler
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Slide-over Episode Drawer */}
      {showEpisodeDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
          <div className="w-[86vw] max-w-sm panel-float h-[100dvh] p-5 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h3 className="text-sm font-bold text-white">Pilih Episode</h3>
              <button
                onClick={() => setShowEpisodeDrawer(false)}
                className="p-2 rounded-full bg-white/10 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4">
              <input
                type="text"
                value={episodeQuery}
                onChange={(e) => setEpisodeQuery(e.target.value)}
                placeholder="Cari episode..."
                className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 outline-none focus:border-brand"
              />
            </div>
            <div className="mt-3 flex-1 overflow-y-auto space-y-2 pr-1">
              {drawerEpisodes.map((ep) => (
                <button
                  key={ep.episodeId}
                  onClick={() => {
                    onSelectEpisode(ep.episodeId);
                    setShowEpisodeDrawer(false);
                  }}
                  className={`episode-cell w-full p-3 rounded-xl text-left text-xs font-medium transition ${
                    ep.episodeId === episodeId
                      ? 'bg-brand text-ink font-bold'
                      : 'bg-white/5 hover:bg-white/15 text-slate-200'
                  }`}
                >
                  {ep.title}
                </button>
              ))}
              {drawerEpisodes.length === 0 && (
                <p className="text-xs text-muted px-1">Episode tidak ditemukan.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
