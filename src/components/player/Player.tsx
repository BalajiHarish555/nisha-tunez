import React, { useState, useRef } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Repeat, Shuffle, ChevronDown, ListMusic, Loader2, Music, Heart, Plus, Share2, Check, Timer, X, Download, Cast } from 'lucide-react';
import { usePlayerStore } from '../../hooks/usePlayerStore';
import { useLibraryStore } from '../../hooks/useLibraryStore';
import { formatArtist } from '../../utils/format';
import { ArtworkImage } from '../ui/ArtworkImage';
import { motion } from 'framer-motion';
import LyricsModal from '../lyrics/LyricsModal';
import { QueueDrawer } from './QueueDrawer';
import { toast } from '../../hooks/useToastStore';
import { useT } from '../../i18n/useT';
import { coverFor } from '../../utils/artwork';
import { cn } from '../../utils/cn';
import { resolvePlayableUrl, isCastAvailable } from '../../hooks/usePlayerStore';

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Echo-style wavy blob: a 9-sided cookie polygon (r modulated by
// cos(9θ)) that rotates slowly behind the icon. Precomputed once.
function blobPoints(sides = 9, indent = 0.09, scale = 50): string {
  const pts: string[] = [];
  const N = 72;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = scale * (1 - indent + indent * Math.cos(sides * a));
    pts.push(`${(scale + r * Math.cos(a)).toFixed(1)},${(scale + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const BLOB_POINTS = blobPoints();

function WavyPlayButton({
  playing,
  loading,
  onToggle,
  sizeClass,
  iconClass,
}: {
  playing: boolean;
  loading: boolean;
  onToggle: (e: React.MouseEvent) => void;
  sizeClass: string;
  iconClass: string;
}) {
  return (
    <button
      onClick={onToggle}
      title={playing ? 'Pause' : 'Play'}
      aria-label={playing ? 'Pause' : 'Play'}
      className={`relative ${sizeClass} flex items-center justify-center hover:scale-105 active:scale-95 transition-transform flex-shrink-0`}
    >
      <svg
        viewBox="0 0 100 100"
        aria-hidden
        className={`absolute inset-0 w-full h-full text-primary drop-shadow-xl ${
          playing || loading ? 'animate-[spin_12s_linear_infinite]' : ''
        }`}
      >
        <polygon points={BLOB_POINTS} fill="currentColor" />
      </svg>
      <span className="relative flex items-center justify-center" style={{ color: 'var(--accent-ink)' }}>
        {loading ? (
          <Loader2 className={`${iconClass} animate-spin`} />
        ) : playing ? (
          <Pause className={`${iconClass} fill-current`} />
        ) : (
          <Play className={`${iconClass} fill-current ml-0.5`} />
        )}
      </span>
    </button>
  );
}

export const MiniPlayer = ({ onExpand }: { onExpand: () => void }) => {
  const { currentSong, isPlaying, isLoadingAudio, togglePlay, nextSong, prevSong, progress, currentTime, duration, setProgress, shuffle, repeat, volume, toggleShuffle, toggleRepeat, setVolume } = usePlayerStore();
  const touchX = useRef<number | null>(null);
  const scrubbing = useRef(false);
  const t = useT();

  if (!currentSong) return null;

  // Echo-style progress ring around the artwork (r=21, C=2*pi*21).
  const RING_C = 2 * Math.PI * 21;
  const ringOffset = RING_C * (1 - Math.max(0, Math.min(100, progress)) / 100);

  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const startX = touchX.current;
    touchX.current = null;
    if (startX === null) return;
    const endX = e.changedTouches[0]?.clientX ?? startX;
    const dx = endX - startX;
    if (dx <= -60) nextSong();
    else if (dx >= 60) prevSong();
  };

  const seekFromClientX = (el: HTMLDivElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    const percent = ((clientX - rect.left) / rect.width) * 100;
    setProgress(Math.max(0, Math.min(100, percent)));
  };
  const handleScrubStart = (e: React.PointerEvent<HTMLDivElement>) => {
    scrubbing.current = true;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* noop */ }
    seekFromClientX(e.currentTarget, e.clientX);
  };
  const handleScrubMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbing.current) return;
    seekFromClientX(e.currentTarget, e.clientX);
  };
  const endScrub = () => { scrubbing.current = false; };

  return (
    <div
      onClick={onExpand}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onExpand(); } }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      role="button"
      tabIndex={0}
      aria-label={`${currentSong?.title || 'Now playing'} — ${t('player_now_playing')}. Press to expand player.`}
      className="mx-3 md:mx-6 mb-2 rounded-[28px] bg-surface/90 backdrop-blur-xl border border-border/50 shadow-2xl cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none overflow-hidden"
    >
      {/* Seekable progress bar with draggable thumb + timestamps */}
      <div className="px-3 pt-2 pb-1" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center text-[10px] text-zinc-400 font-mono mb-1.5 px-0.5">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
        <div
          onPointerDown={handleScrubStart}
          onPointerMove={handleScrubMove}
          onPointerUp={endScrub}
          onPointerCancel={endScrub}
          role="slider"
          aria-label="Seek position"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          className="w-full py-1.5 -my-1.5 cursor-pointer touch-none select-none"
        >
          <div className="w-full h-1.5 bg-white/15 rounded-full relative group shadow-inner">
            <div className="absolute left-0 top-0 h-full bg-primary rounded-full transition-[width] duration-150 ease-linear" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
            <div
              className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-[0_0_6px_rgba(255,255,255,0.6)] group-hover:scale-125 transition-transform pointer-events-none"
              style={{ left: `calc(${Math.max(0, Math.min(100, progress))}% - 6px)` }}
            />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 items-center gap-2 p-2.5">
        {/* Left: artwork + track info */}
        <div className="flex items-center gap-3 min-w-0">
        {/* Circular artwork with progress ring */}
        <div className="relative w-12 h-12 flex-shrink-0" aria-hidden>
          <svg viewBox="0 0 48 48" className="absolute inset-0 w-full h-full -rotate-90">
            <circle cx="24" cy="24" r="21" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
            <circle
              cx="24"
              cy="24"
              r="21"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={RING_C}
              strokeDashoffset={ringOffset}
              className="text-primary"
            />
          </svg>
          <div className="absolute inset-[6px]">
            <ArtworkImage
              src={coverFor(currentSong)}
              alt=""
              className="w-full h-full rounded-full object-cover"
              iconSize="w-4 h-4"
            />
          </div>
        </div>

        {/* Track info */}
        <div className="flex-1 min-w-0 overflow-hidden">
          <div className="text-primary font-medium truncate text-sm">
            {currentSong.title}
          </div>
          <div className="text-zinc-400 text-xs truncate">{formatArtist(currentSong.artist)}</div>
        </div>
        </div>

        {/* Center: playback controls */}
        <div className="flex items-center justify-center gap-0.5">
          <button
            onClick={(e) => { e.stopPropagation(); toggleShuffle(); }}
            title="Shuffle"
            aria-label="Toggle shuffle"
            aria-pressed={shuffle}
            className={cn('p-2 rounded-full transition-all active:scale-95 flex items-center justify-center', shuffle ? 'text-primary bg-white/10' : 'text-secondary hover:text-primary hover:bg-white/10')}
          >
            <Shuffle className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); prevSong(); }}
            title="Previous"
            aria-label="Previous track"
            className="p-2 rounded-full text-secondary hover:text-primary hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>
          <span onClick={(e) => e.stopPropagation()}>
            <WavyPlayButton
              playing={isPlaying}
              loading={isLoadingAudio}
              onToggle={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
              sizeClass="w-11 h-11"
              iconClass="w-5 h-5"
            />
          </span>
          <button
            onClick={(e) => { e.stopPropagation(); nextSong(); }}
            title="Next"
            aria-label="Next track"
            className="p-2 rounded-full text-secondary hover:text-primary hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); toggleRepeat(); }}
            title="Repeat"
            aria-label="Toggle repeat"
            className={cn('p-2 rounded-full transition-all active:scale-95 flex items-center justify-center relative', repeat !== 'off' ? 'text-primary bg-white/10' : 'text-secondary hover:text-primary hover:bg-white/10')}
          >
            <Repeat className="w-4 h-4" />
            {repeat === 'one' && <span className="absolute text-[8px] font-bold">1</span>}
          </button>
          </div>
          {/* Right: volume controls */}
          <div className="flex items-center justify-end gap-1">
            <button
            onClick={(e) => { e.stopPropagation(); setVolume(volume > 0 ? 0 : 0.8); }}
            title="Volume"
            aria-label="Toggle mute"
            className="hidden sm:flex p-2 rounded-full text-secondary hover:text-primary hover:bg-white/10 active:scale-95 transition-all items-center justify-center"
          >
            {volume > 0 ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="hidden md:block w-16 h-1 accent-primary cursor-pointer"
            aria-label="Volume"
          />
        </div>
      </div>
    </div>
  );
};

export const FullPlayer = ({ onClose }: { onClose: () => void }) => {
  const { currentSong, isPlaying, isLoadingAudio, togglePlay, nextSong, prevSong, progress, currentTime, duration, setProgress, volume, setVolume, shuffle, repeat, toggleShuffle, toggleRepeat, queue, playSong, sleepEndsAt, setSleepTimer } = usePlayerStore();
  const { toggleLike, isLiked, playlists, createPlaylist, addToPlaylist } = useLibraryStore();
  const offlineTracks = useLibraryStore((s) => s.offlineTracks);
  const [showLyricsModal, setShowLyricsModal] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [newPlName, setNewPlName] = useState('');
  const t = useT();
  const [shareState, setShareState] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const casting = usePlayerStore((s) => s.casting);
  const shareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (shareTimer.current) clearTimeout(shareTimer.current);
    };
  }, []);

  const offlineAlive = useRef(true);
  React.useEffect(() => {
    offlineAlive.current = true;
    return () => {
      offlineAlive.current = false;
    };
  }, []);

  const scrubbing = useRef(false);

  React.useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  if (!currentSong) return null;

  const liked = isLiked(currentSong.id);
  const sleepLeftMin = sleepEndsAt ? Math.max(0, Math.ceil((sleepEndsAt - Date.now()) / 60000)) : 0;

  const handleCastToggle = async () => {
    const st = usePlayerStore.getState();
    if (st.casting) {
      st.stopCasting();
      toast('Cast disconnected');
      return;
    }
    if (!isCastAvailable()) {
      toast(t('player_cast_need_chrome'));
      return;
    }
    toast(t('player_cast_search'));
    const ok = await st.startCasting();
    toast(ok ? t('player_cast_found') : t('player_cast_none'));
  };
  const offlineSaved = offlineTracks.some((t) => t.id === currentSong.id);

  const handleOfflineToggle = async () => {
    if (offlineBusy) return;
    const lib = useLibraryStore.getState();
    if (offlineSaved) {
      await lib.removeOffline(currentSong.id);
      if (offlineAlive.current) toast(t('player_offline_removed'));
      return;
    }
    setOfflineBusy(true);
    try {
      const url = await resolvePlayableUrl(currentSong);
      if (!offlineAlive.current) return;
      if (!url) {
        toast(t('player_offline_noresolve'));
        return;
      }
      const res = await lib.saveOffline(currentSong, url);
      if (!offlineAlive.current) return;
      if (res === 'saved') toast(t('player_offline_saved_msg'));
      else toast(t('player_offline_fail'));
    } finally {
      if (offlineAlive.current) setOfflineBusy(false);
    }
  };

  const isYouTubeId = /^[A-Za-z0-9_-]{11}$/.test(currentSong.id);
  const shareSong = async () => {
    const text = `${currentSong.title} — ${formatArtist(currentSong.artist)}`;
    const url = isYouTubeId ? `https://www.youtube.com/watch?v=${currentSong.id}` : window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: currentSong.title, text, url });
        setShareState('shared');
        toast(t('player_shared'));
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setShareState('copied');
        toast(t('player_copied'));
      } else {
        toast(t('player_share_unavailable'));
        return;
      }
    } catch {
      // User cancelled the share sheet — stay idle.
      return;
    }
    if (shareTimer.current) clearTimeout(shareTimer.current);
    shareTimer.current = setTimeout(() => setShareState('idle'), 2000);
  };

  const seekFromClientX = (el: HTMLDivElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    const percent = ((clientX - rect.left) / rect.width) * 100;
    setProgress(Math.max(0, Math.min(100, percent)));
  };

  const handleScrubStart = (e: React.PointerEvent<HTMLDivElement>) => {
    // Pointer capture keeps move/up events flowing to the bar even when
    // the finger slides off it — this is what makes drag-scrubbing work
    // for both mouse and touch with a single code path.
    scrubbing.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Older browsers: moves still arrive via bubbling in most cases.
    }
    seekFromClientX(e.currentTarget, e.clientX);
  };

  const handleScrubMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbing.current) return;
    seekFromClientX(e.currentTarget, e.clientX);
  };

  const endScrub = () => {
    scrubbing.current = false;
  };

  const formattedArtist = formatArtist(currentSong.artist);
  const albumDisplay = (currentSong.album && currentSong.album !== 'YouTube Music') ? currentSong.album : '';
  const metadataSubtext = [formattedArtist, albumDisplay].filter(Boolean).join(' • ');

  return (
    <motion.div 
      initial={{ opacity: 0, y: '100%' }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      role="dialog"
      aria-modal="true"
      aria-label={t('player_now_playing')}
      className="fixed inset-0 z-[100] bg-base flex flex-col overflow-hidden"
    >
      {/* Dynamic Background Glow (Cinematic Vibe) */}
      <div
        className="absolute inset-0 bg-cover bg-center blur-3xl opacity-40 pointer-events-none scale-125 transition-all duration-1000"
        style={{ backgroundImage: `url(${coverFor(currentSong)})` }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: `radial-gradient(circle at center, rgba(255, 180, 0, 0.2) 0%, #121212 75%)`, backdropFilter: 'blur(40px)' }}
      />

      {/* Header Bar — drag down anywhere here to minimize */}
      <motion.div
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0.18}
        dragMomentum={false}
        onDragEnd={(_e, info) => {
          if (info.offset.y > 110 || info.velocity.y > 800) onClose();
        }}
        className="relative z-20 now-playing-header-bar px-4 md:px-12 pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 touch-none select-none"
      >
        <button
          onClick={onClose}
          className="header-left-btn px-4 py-2.5 text-zinc-100 hover:text-white transition-colors bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md shadow-lg border border-white/15 flex items-center gap-2 text-sm font-medium active:scale-95"
        >
          <ChevronDown className="w-5 h-5" />
          <span>{t('player_minimize')}</span>
        </button>

        <div className="header-title-block">
          <div className="text-xs font-bold text-primary/80 uppercase tracking-widest">{t('player_now_playing')}</div>
        </div>

        <button
          onClick={() => setShowQueue(true)}
          title={t('player_queue')}
          aria-label={t('player_open_queue')}
          className="header-right-btn p-3 text-secondary hover:text-primary transition-colors bg-white/5 rounded-full backdrop-blur-md hover:bg-white/10 active:scale-95"
        >
          <ListMusic className="w-5 h-5" />
          {queue.length > 0 && (
            <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-primary text-black text-[11px] font-bold flex items-center justify-center">
              {queue.length}
            </span>
          )}
        </button>
      </motion.div>

      {/* Centered Single Container */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-6 max-w-2xl mx-auto w-full space-y-5 my-auto">
        {/* Album Artwork with Ambient Glow Behind It */}
        <motion.div
          layoutId="album-art"
          className="relative group flex-shrink-0 flex items-center justify-center"
        >
          <div
            className="cinematic-blur absolute w-80 h-80 rounded-full pointer-events-none"
            style={{
              background: 'radial-gradient(circle, rgba(255, 180, 0, 0.28) 0%, rgba(0, 0, 0, 0) 70%)',
              filter: 'blur(60px)',
              zIndex: 0,
            }}
          />
          <ArtworkImage
            src={coverFor(currentSong)}
            alt={currentSong.title}
            className="relative z-10 w-64 h-64 md:w-80 md:h-80 rounded-3xl shadow-2xl object-cover border border-white/10"
            iconSize="w-16 h-16"
          />
        </motion.div>

        {/* Title & Metadata Pill with Marquee */}
        <div className="text-center space-y-3 w-full">
          <h1 className="text-xl md:text-3xl font-bold text-primary tracking-tight px-4 line-clamp-2 leading-snug break-words">
            {currentSong.title}
          </h1>
          <div className="metadata-pill shadow-lg mt-2 mb-2">
            <p className="metadata-pill-text text-sm md:text-[0.9375rem] font-medium text-[#d4d4d8] md:text-zinc-200 tracking-wide">
              {metadataSubtext}
            </p>
          </div>
          {(() => {
            const q = currentSong.audioQuality || '';
            if (!q) return null;
            const lossless = /flac|lossless|hi-?res/i.test(q);
            // Long labels ("FLAC 16-bit/44.1kHz (Lossless)") don't fit a pill —
            // compact them to a premium-looking badge.
            const label = lossless ? 'FLAC · Lossless' : q;
            return (
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-semibold tracking-wider uppercase ${
                  lossless
                    ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                    : 'border-white/10 bg-white/5 text-zinc-400'
                }`}
              >
                {label}
              </span>
            );
          })()}
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={handleCastToggle}
              title={casting ? t('player_cast_stop') : t('player_cast')}
              className={`flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
                casting ? 'text-primary' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Cast className="w-3.5 h-3.5" />
              {casting ? t('player_casting') : t('player_cast')}
            </button>
            <button
              onClick={handleOfflineToggle}
              disabled={offlineBusy}
              title={offlineSaved ? t('player_offline_saved') : t('player_offline_save')}
              className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-zinc-400 hover:text-white transition-colors disabled:opacity-60"
            >
              {offlineBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : offlineSaved ? (
                <Check className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {offlineBusy ? t('player_offline_saving') : offlineSaved ? t('player_offline_saved') : t('player_offline_save')}
            </button>
          </div>

        </div>

        {/* Secondary Action Row with Snappy Hover Scale & Glow */}
        <div className="action-bar-container w-full">
          <button
            onClick={() => toggleLike(currentSong.id)}
            aria-pressed={liked}
            className={`action-btn h-10 w-10 rounded-xl border border-white/15 backdrop-blur-md flex items-center justify-center flex-shrink-0 ${
              liked ? 'bg-primary text-black border-primary' : 'bg-white/10 text-zinc-100'
            }`}
            title={liked ? t('player_unlike') : t('player_like')}
          >
            <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
          </button>

          <button
            onClick={() => setShowLyricsModal(true)}
            className="action-btn lyrics-btn flex-1 bg-white/10 text-zinc-100 border border-white/15 rounded-xl px-4 gap-2.5 font-medium text-xs md:text-sm backdrop-blur-md shadow-lg"
          >
            <Music className="w-4 h-4 text-primary flex-shrink-0" />
            <span>{t('player_view_lyrics')}</span>
          </button>

          <div className="relative flex-shrink-0">
            <button
              onClick={() => setShowPlaylistPicker((v) => !v)}
              className="action-btn h-10 w-10 bg-white/10 text-zinc-100 border border-white/15 rounded-xl backdrop-blur-md flex items-center justify-center"
              title={t('player_add_playlist')}
              aria-expanded={showPlaylistPicker}
            >
              <Plus className="w-5 h-5" />
            </button>
            {showPlaylistPicker && (
              <div className="absolute bottom-12 right-0 w-60 rounded-2xl bg-[#1a1a1e] border border-white/10 shadow-2xl p-2 z-20">
                <p className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-widest text-zinc-500 uppercase">
                  {t('library_save_to_playlist')}
                </p>
                <div className="max-h-48 overflow-y-auto">
                  {playlists.length === 0 && (
                    <p className="px-3 py-2 text-xs text-secondary">{t('library_no_playlists_yet')}</p>
                  )}
                  {playlists.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        addToPlaylist(p.id, [currentSong]);
                        setShowPlaylistPicker(false);
                        toast(t('player_save_to', { name: p.name }));
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10 transition-colors"
                    >
                      <span className="block text-sm font-medium truncate">{p.name}</span>
                      <span className="block text-[11px] text-secondary">
                        {t('library_tracks_count', { n: p.tracks.length, s: p.tracks.length === 1 ? '' : 's' })}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5 p-2 border-t border-white/10 mt-1">
                  <input
                    value={newPlName}
                    onChange={(e) => setNewPlName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newPlName.trim()) {
                        const pl = createPlaylist(newPlName.trim());
                        addToPlaylist(pl.id, [currentSong]);
                        setNewPlName('');
                        setShowPlaylistPicker(false);
                        toast(t('player_save_to', { name: pl.name }));
                      }
                    }}
                    placeholder={t('library_new_playlist_hint')}
                    className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-primary placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                  <button
                    onClick={() => {
                      if (!newPlName.trim()) return;
                      const pl = createPlaylist(newPlName.trim());
                      addToPlaylist(pl.id, [currentSong]);
                      setNewPlName('');
                      setShowPlaylistPicker(false);
                      toast(t('player_save_to', { name: pl.name }));
                    }}
                    className="px-2.5 py-1.5 bg-white text-black rounded-lg text-xs font-semibold hover:opacity-90"
                  >
                    {t('player_add')}
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={shareSong}
            className="action-btn h-10 w-10 bg-white/10 text-zinc-100 border border-white/15 rounded-xl backdrop-blur-md flex items-center justify-center flex-shrink-0"
            title={shareState === 'copied' ? t('player_copied') : shareState === 'shared' ? t('player_shared') : t('player_share')}
          >
            {shareState === 'idle' ? <Share2 className="w-5 h-5" /> : <Check className="w-5 h-5 text-primary" />}
          </button>
        </div>

        {/* Timeline Progress Bar with Glowing Progress Fill & Thumb Handle */}
        <div className="w-full space-y-2">
          <div
            onPointerDown={handleScrubStart}
            onPointerMove={handleScrubMove}
            onPointerUp={endScrub}
            onPointerCancel={endScrub}
            role="slider"
            aria-label="Seek position"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
            className="w-full py-2.5 -my-2.5 cursor-pointer touch-none select-none"
          >
            <div className="w-full h-2 bg-[rgba(255,255,255,0.2)] rounded-full relative group shadow-inner border border-white/10">
              <div className="absolute left-0 top-0 h-full progress-bar-fill rounded-full transition-all" style={{ width: `${progress}%` }} />
              <div
                className="progress-bar-thumb absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.5)] group-hover:scale-125 transition-transform pointer-events-none"
                style={{ left: `calc(${progress}% - 7px)` }}
              />
            </div>
          </div>
          <div className="flex justify-between items-center text-xs text-zinc-300 font-semibold px-1 pt-2 font-mono">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Playback Controls & Centered Volume Control */}
        <div className="w-full space-y-6 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-center gap-6 md:gap-10">
            <button
              onClick={toggleShuffle}
              aria-pressed={shuffle}
              aria-label={shuffle ? 'Shuffle on' : 'Shuffle off'}
              className={`p-3 rounded-xl hover:scale-110 transition-all duration-200 ${
                shuffle ? 'bg-primary/20 text-primary shadow-[0_0_10px_rgba(255,255,255,0.15)]' : 'text-secondary hover:text-primary bg-white/5'
              }`}
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button onClick={prevSong} className="text-secondary hover:text-primary hover:scale-110 transition-transform duration-200 p-2">
              <SkipBack className="w-7 h-7 fill-current" />
            </button>

            <WavyPlayButton
              playing={isPlaying}
              loading={isLoadingAudio}
              onToggle={togglePlay}
              sizeClass="w-16 h-16 md:w-20 md:h-20"
              iconClass="w-8 h-8"
            />

            <button onClick={nextSong} className="text-secondary hover:text-primary hover:scale-110 transition-transform duration-200 p-2">
              <SkipForward className="w-7 h-7 fill-current" />
            </button>

            <button
              onClick={toggleRepeat}
              aria-label={repeat === 'off' ? 'Repeat off' : repeat === 'all' ? 'Repeat all' : 'Repeat one'}
              aria-pressed={repeat !== 'off'}
              className={`p-3 rounded-xl hover:scale-110 transition-all duration-200 ${
                repeat !== 'off' ? 'bg-primary/20 text-primary shadow-[0_0_10px_rgba(255,255,255,0.15)]' : 'text-secondary hover:text-primary bg-white/5'
              }`}
            >
              <Repeat className="w-5 h-5" />
            </button>
          </div>

          <div className="relative flex items-center justify-center gap-3.5 max-w-xs mx-auto pt-2 px-4 py-2 bg-white/5 border border-white/10 rounded-full backdrop-blur-md">
            <Volume2
              className="w-4 h-4 text-zinc-300 flex-shrink-0 cursor-pointer hover:text-primary transition-colors"
              onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
            />
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              aria-label={t('player_volume')}
            style={{ '--volume-percent': `${volume * 100}%` } as any}
            className="miniplayer-volume-slider cursor-pointer hidden md:block flex-shrink-0"
          />
            <button
              onClick={() => setShowSleepMenu((v) => !v)}
              title={sleepEndsAt ? t('player_sleep_in', { m: sleepLeftMin }) : t('player_sleep_timer')}
              aria-expanded={showSleepMenu}
              className={`flex items-center gap-1 flex-shrink-0 transition-colors ${
                sleepEndsAt ? 'text-primary' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Timer className="w-4 h-4" />
              {sleepEndsAt !== null && (
                <span className="text-[11px] font-mono font-semibold">{sleepLeftMin}m</span>
              )}
            </button>
            {showSleepMenu && (
              <div className="absolute bottom-12 right-0 w-44 rounded-2xl bg-[#1a1a1e] border border-white/10 shadow-2xl p-2 z-20">
                <p className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-widest text-zinc-500 uppercase">
                  {t('player_sleep_title')}
                </p>
                {[15, 30, 45, 60].map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      setSleepTimer(m);
                      setShowSleepMenu(false);
                      toast(t('player_sleep_set', { m }));
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-sm hover:bg-white/10 transition-colors text-zinc-100"
                  >
                    {t('player_minutes', { m })}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setSleepTimer(null);
                    setShowSleepMenu(false);
                    toast(t('player_sleep_off'));
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-sm text-secondary hover:text-white hover:bg-white/10 transition-colors"
                >
                  {t('player_sleep_off_btn')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {showLyricsModal && (
        <LyricsModal
          artist={currentSong.artist}
          track={currentSong.title}
          onClose={() => setShowLyricsModal(false)}
        />
      )}

      {showQueue && (
        <QueueDrawer
          queue={queue}
          currentSongId={currentSong.id}
          onPlay={(song) => playSong(song, queue)}
          onClose={() => setShowQueue(false)}
        />
      )}
    </motion.div>
  );
};
