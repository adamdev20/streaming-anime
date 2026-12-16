import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Lightbulb,
  ListVideo,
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
} from '../services/animeApi';
import { UserProfile, getRankTier, userService } from '../services/userService';
import { supabase } from '../lib/supabase';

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
  const [embedUrl, setEmbedUrl] = useState<string>('');
  const [activeServerId, setActiveServerId] = useState<string>('');
  const [loadingStream, setLoadingStream] = useState<boolean>(true);
  const [switchingServer, setSwitchingServer] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [blockPopups, setBlockPopups] = useState<boolean>(false);
  const [lightsOff, setLightsOff] = useState(false);
  const [showEpisodeDrawer, setShowEpisodeDrawer] = useState(false);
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
    setEmbedUrl('');
    setActiveServerId('');

    async function loadEpisode() {
      try {
        const data = await animeApi.getEpisodeStream(episodeId, source);
        if (!active) return;

        setStreamData(data);
        setEmbedUrl(data.defaultStreamingUrl || '');
        setActiveServerId(data.defaultServerId || '');

        if (!data.defaultStreamingUrl) {
          setStreamError(
            'Link stream tidak tersedia. Silakan pilih salah satu server/resolusi di bawah.'
          );
        }

        const targetAnimeId =
          data.animeId || episodeId.replace(/-episode-\d+.*$/i, '');

        if (targetAnimeId) {
          animeApi
            .getAnimeDetail(targetAnimeId, source)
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
              animeTitle: animeTitle || data.title,
              posterUrl,
              episodeId,
              episodeNumber: data.title,
            })
            .catch(() => {});
        }
      } catch (err: unknown) {
        if (!active) return;
        setStreamError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat video episode ini. Coba ganti server atau episode lain.'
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
  }, [episodeId, source]);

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
            ? `LEVEL UP! Naik ke Level ${res.new_level} (+${res.xp_gained} XP)`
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

  const handleSwitchServer = async (srv: StreamServer) => {
    setActiveServerId(srv.serverId);
    setSwitchingServer(true);
    setStreamError(null);
    try {
      const url = await animeApi.getServerEmbedUrl(
        srv.serverId,
        source,
        srv.directUrl
      );
      if (url) {
        setEmbedUrl(url);
      } else {
        setStreamError('Server ini tidak mengembalikan link video. Coba server lain.');
      }
    } catch {
      setStreamError('Gagal mengganti server streaming. Coba pilih server lain.');
    } finally {
      setSwitchingServer(false);
    }
  };

  const handleNextServer = () => {
    const servers = (streamData?.qualities || [])
      .flatMap((q) => q.serverList)
      .filter((s) => !/desustream/i.test(s.title));
    if (servers.length === 0) return;
    const current = servers.findIndex((s) => s.serverId === activeServerId);
    handleSwitchServer(servers[(current + 1) % servers.length]);
  };

  const loadComments = async () => {
    const { data } = await supabase
      .from('episode_comments')
      .select('id, content, is_spoiler, created_at, profiles(username, avatar_url, level)')
      .eq('episode_slug', episodeId)
      .order('created_at', { ascending: false });
    if (data) setComments(data as unknown as CommentItem[]);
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

  return (
    <div className="pt-20 sm:pt-24 pb-28 lg:pb-20 px-3 sm:px-4 max-w-6xl mx-auto relative">
      {/* Lights-Off Cinema Overlay */}
      {lightsOff && (
        <div
          onClick={() => setLightsOff(false)}
          className="fixed inset-0 bg-black/90 z-30 transition-opacity"
        />
      )}

      {/* Level-Up / XP Glass Toast */}
      {xpToast && (
        <div className="fixed bottom-24 lg:bottom-6 right-3 sm:right-6 z-50 liquid-glass-heavy px-4 py-3 rounded-2xl flex items-center gap-2.5 border-[#f47521]/60 animate-bounce max-w-[90vw]">
          <Sparkles className="w-5 h-5 text-[#f47521] shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-white">{xpToast}</span>
        </div>
      )}

      {/* Video Player Frame */}
      <div className="relative z-40 rounded-[20px] sm:rounded-[26px] overflow-hidden liquid-glass aspect-video bg-black">
        {loadingStream || switchingServer ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300 text-xs sm:text-sm">
            <div className="w-7 h-7 border-2 border-[#f47521] border-t-transparent rounded-full animate-spin" />
            <span>{switchingServer ? 'Menghubungkan server...' : 'Memuat stream video...'}</span>
          </div>
        ) : embedUrl ? (
          <iframe
            key={`${embedUrl}-${blockPopups ? 'shield' : 'open'}`}
            src={embedUrl}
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
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-5 text-center text-slate-300 text-xs sm:text-sm">
            <AlertCircle className="w-6 h-6 text-[#f47521]" />
            <span>{streamError || 'Stream video belum tersedia.'}</span>
          </div>
        )}
      </div>

      {/* Helper Bar: Anti-Popup Toggle & Direct Link */}
      {embedUrl && (
        <div className="relative z-40 mt-2.5 flex items-center justify-between gap-2 px-0.5 text-[11px] sm:text-xs text-slate-400">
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
            className="px-2.5 py-1.5 rounded-xl border bg-white/5 border-white/10 text-slate-300"
          >
            Server berikutnya
          </button>

          <a
            href={embedUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#f47521] hover:underline font-medium py-1"
          >
            <span>Buka Tab Baru</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>
      )}

      {/* Floating Glass Control Dock */}
      <div className="relative z-40 mt-3 liquid-glass rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base md:text-lg font-display font-bold text-white leading-snug line-clamp-2">
            {streamData?.title || 'Memuat...'}
          </h1>
          <p className="text-xs text-slate-400 truncate mt-0.5">{animeTitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={!streamData?.prevEpisodeId}
            onClick={() => streamData?.prevEpisodeId && onSelectEpisode(streamData.prevEpisodeId)}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-40 text-xs font-medium flex items-center gap-1 min-h-[38px]"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>

          <button
            onClick={() => setShowEpisodeDrawer(true)}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-medium flex items-center gap-1.5 min-h-[38px]"
          >
            <ListVideo className="w-3.5 h-3.5 text-[#f47521]" />
            <span>Episode</span>
          </button>

          <button
            onClick={() => setLightsOff(!lightsOff)}
            className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition min-h-[38px] ${
              lightsOff
                ? 'bg-[#f47521] text-white border-[#f47521]'
                : 'bg-white/5 text-slate-200 border-white/10 hover:bg-white/15'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>{lightsOff ? 'Lampu On' : 'Cinema'}</span>
          </button>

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
            className="ml-auto sm:ml-0 px-3.5 py-2 rounded-xl btn-sunset-glass disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1 min-h-[38px]"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Multi-Server & Resolution Selector */}
      {streamData && streamData.qualities.length > 0 && (
        <div className="mt-4 liquid-glass rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-slate-300 uppercase tracking-wider">
            <Server className="w-4 h-4 text-[#f47521]" />
            <span>Pilih Resolusi & Server Streaming</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {streamData.qualities.map((q) => (
              <div key={q.title} className="bg-white/5 rounded-xl p-3 border border-white/10">
                <span className="text-xs font-bold text-[#f47521]">{q.title}</span>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {q.serverList.map((srv) => (
                    <button
                      key={srv.serverId}
                      onClick={() => handleSwitchServer(srv)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs transition ${
                        activeServerId === srv.serverId
                          ? 'bg-[#f47521] text-white font-semibold'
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
      <div className="mt-5 sm:mt-6 liquid-glass rounded-2xl p-4 sm:p-5">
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
              className="w-full bg-white/5 border border-white/15 rounded-xl p-3 text-xs sm:text-sm text-white placeholder-slate-400 outline-none focus:border-[#f47521]"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSpoiler}
                  onChange={(e) => setIsSpoiler(e.target.checked)}
                  className="rounded accent-[#f47521]"
                />
                <span>Tandai sebagai Spoiler</span>
              </label>
              <button
                type="submit"
                className="btn-sunset-glass px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Kirim
              </button>
            </div>
          </form>
        ) : (
          <p className="text-xs text-slate-400 mb-4">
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
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover shrink-0 ${tier.ringClass}`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="text-xs font-bold text-white truncate">
                      {c.profiles?.username}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border ${tier.badgeClass}`}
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
          <div className="w-[86vw] max-w-sm liquid-glass-heavy h-full p-5 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h3 className="text-sm font-bold text-white">Pilih Episode</h3>
              <button
                onClick={() => setShowEpisodeDrawer(false)}
                className="p-2 rounded-full bg-white/10 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 flex-1 overflow-y-auto space-y-2 pr-1">
              {(animeDetail?.episodeList || []).map((ep) => (
                <button
                  key={ep.episodeId}
                  onClick={() => {
                    onSelectEpisode(ep.episodeId);
                    setShowEpisodeDrawer(false);
                  }}
                  className={`w-full p-3 rounded-xl text-left text-xs font-medium transition ${
                    ep.episodeId === episodeId
                      ? 'bg-[#f47521] text-white font-bold'
                      : 'bg-white/5 hover:bg-white/15 text-slate-200'
                  }`}
                >
                  {ep.title}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
