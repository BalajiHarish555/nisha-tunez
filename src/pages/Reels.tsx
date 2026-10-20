import React, { useCallback, useEffect, useMemo, useRef, useState, useLayoutEffect } from 'react';
import { Ban, Check, Heart, ListPlus, Pause, Play, RefreshCw, Share2, Download, WifiOff } from 'lucide-react';
import { useT } from '../i18n/useT';
import { useSettingsStore, MUSIC_LANGUAGES } from '../hooks/useSettingsStore';
import { usePlayerStore, getAudioAnalyser, resolvePlayableUrl } from '../hooks/usePlayerStore';
import { useAuthStore } from '../hooks/useAuthStore';
import { useNavStore } from '../hooks/useNavStore';
import { useLibraryStore } from '../hooks/useLibraryStore';
import { toast } from '../hooks/useToastStore';
import { ArtworkImage, proxyUrl } from '../components/ui/ArtworkImage';
import { getAvailableMoods, getReelFeed } from '../utils/api';
import {
  ReelFeedItem,
  ReelQueuedEvent,
  activeWindow,
  appendFeedItems,
  availabilityMeta,
  chunkEvents,
  feedSongs,
  nextSeed,
  pushReelEvent,
  reelItemToSong,
  shouldCelebrateDiscovery,
} from '../utils/reels';
import { cn } from '../utils/cn';
import { formatArtist } from '../utils/format';

const DEFAULT_MOODS: { id: string; label: string }[] = [
  { id: 'dreamy', label: 'Dreamy' },
  { id: 'energy', label: 'Energy' },
  { id: 'focus', label: 'Focus' },
  { id: 'chill', label: 'Chill' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'dark', label: 'Dark' },
  { id: 'nostalgic', label: 'Nostalgic' },
  { id: 'peaceful', label: 'Peaceful' },
];

const fmtDur = (s?: number) => {
  if (!s || isNaN(s)) return '';
  const m = Math.floor(s / 60);
  return `${m}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
};

// Lightweight dominant-color extraction from an image URL (canvas-based, no deps).
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h = Math.round(h * 60);
  if (h < 0) h += 360;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let seg: [number, number, number] = [0, 0, 0];
  if (h < 60) seg = [c, x, 0];
  else if (h < 120) seg = [x, c, 0];
  else if (h < 180) seg = [0, c, x];
  else if (h < 240) seg = [0, x, c];
  else if (h < 300) seg = [x, 0, c];
  else seg = [c, 0, x];
  return [Math.round((seg[0] + m) * 255), Math.round((seg[1] + m) * 255), Math.round((seg[2] + m) * 255)];
}

interface ArtworkPalette {
  /** Primary light field — the artwork's dominant hue, capped in lightness so
   *  near-white covers still yield a coloured glow instead of a white wash. */
  primary: string;
  /** Secondary light field — the artwork's most frequent *differing* hue
   *  (or a +55° hue-relative fallback), kept dark and translucent. */
  accent: string;
}

const DEFAULT_PALETTE: ArtworkPalette = {
  primary: 'rgba(120,80,200,0.55)',
  accent: 'rgba(50,95,190,0.4)',
};

/** Extract {primary, accent} from a 64px proxy copy of the artwork. Reading
 *  the proxy (same-origin) instead of the raw cover keeps the canvas untainted
 *  (no preflight/CORS dependency) and avoids decoding the full-resolution
 *  image a second time per mounted card. */
function useArtworkPalette(src?: string): ArtworkPalette {
  const [palette, setPalette] = useState<ArtworkPalette>(DEFAULT_PALETTE);
  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        const ctx = c.getContext('2d');
        if (!ctx || cancelled) return;
        c.width = 32;
        c.height = 32;
        ctx.drawImage(img, 0, 0, 32, 32);
        const data = ctx.getImageData(0, 0, 32, 32).data;
        const buckets = new Map<string, { n: number; r: number; g: number; b: number }>();
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a < 128 || r + g + b < 60) continue;
          const key = `${r >> 4},${g >> 4},${b >> 4}`;
          const cur = buckets.get(key);
          if (cur) cur.n += 1;
          else buckets.set(key, { n: 1, r, g, b });
        }
        if (!buckets.size || cancelled) return;
        const sorted = [...buckets.values()].sort((a, b) => b.n - a.n);
        const p = sorted[0];
        const [ph, ps, pl] = rgbToHsl(p.r, p.g, p.b);
        let accent: { r: number; g: number; b: number } | null = null;
        for (const cand of sorted.slice(1, 8)) {
          const [ch] = rgbToHsl(cand.r, cand.g, cand.b);
          const dist = Math.min(Math.abs(ch - ph), 360 - Math.abs(ch - ph));
          if (dist > 45) {
            accent = cand;
            break;
          }
        }
        if (!accent) {
          const [ar, ag, ab] = hslToRgb((ph + 55) % 360, Math.max(ps, 0.45), Math.min(Math.max(pl, 0.3), 0.55));
          accent = { r: ar, g: ag, b: ab };
        }
        if (cancelled) return;
        const [pr, pg, pb] = hslToRgb(ph, Math.min(Math.max(ps, 0.35), 0.9), Math.min(pl, 0.55));
        setPalette({ primary: `rgba(${pr},${pg},${pb},0.55)`, accent: `rgba(${accent.r},${accent.g},${accent.b},0.4)` });
      } catch {
        // Unreadable canvas — keep the dark violet/blue fallback palette.
      }
    };
    img.src = proxyUrl(src, 64);
    return () => {
      cancelled = true;
    };
  }, [src]);
  return palette;
}

interface ReelCardProps {
  item: ReelFeedItem;
  onPlay: (item: ReelFeedItem) => void;
  onLike: (item: ReelFeedItem) => void;
  onHide: (item: ReelFeedItem) => void;
  onQueue: (item: ReelFeedItem) => void;
  /** Only badge discoveries when the feed actually mixes buckets — a fresh
   *  user's all-discovery feed would otherwise stamp every card. */
  showDiscoveryBadge?: boolean;
  /** Caps the card width (px) so it stays square while clearing the taller
   *  floating header stack; 0 falls back to the pure-CSS cap. */
  cardCap?: number;
  /** Top padding for the card stage — tracks the measured header stack
   *  (title + mood chips + optional hint banner) so the banner never sits
   *  flush against the card's top edge. */
  topPad?: number;
}

const ReelCard = React.memo(function ReelCard({
  item,
  onPlay,
  onLike,
  onHide,
  onQueue,
  showDiscoveryBadge = false,
  cardCap = 0,
  topPad = 128,
}: ReelCardProps) {
  const t = useT();
  const liked = useLibraryStore((s) => s.likedIds.includes(item.id));
  const queued = usePlayerStore((s) => s.queue.some((q) => q.id === item.id));
  const offlineSaved = useLibraryStore((s) => s.offlineTracks.some((t) => t.id === item.id));
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [shareState, setShareState] = useState<'idle' | 'shared' | 'copied'>('idle');
  const shareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleShare = async () => {
    const song = reelItemToSong(item);
    const text = `${song.title} — ${formatArtist(song.artist)}`;
    const url = /^[A-Za-z0-9_-]{11}$/.test(song.id)
      ? `https://www.youtube.com/watch?v=${song.id}`
      : window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: song.title, text, url });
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
      return;
    }
    if (shareTimer.current) clearTimeout(shareTimer.current);
    shareTimer.current = setTimeout(() => setShareState('idle'), 2000);
  };

  useEffect(
    () => () => {
      if (shareTimer.current) clearTimeout(shareTimer.current);
    },
    [],
  );

  const handleSaveOffline = async () => {
    if (offlineBusy) return;
    const lib = useLibraryStore.getState();
    if (offlineSaved) {
      await lib.removeOffline(item.id);
      toast(t('player_offline_removed'));
      return;
    }
    setOfflineBusy(true);
    try {
      const song = reelItemToSong(item);
      const url = await resolvePlayableUrl(song);
      if (!url) {
        toast(t('player_offline_noresolve'));
        return;
      }
      const res = await lib.saveOffline(song, url);
      toast(res === 'saved' ? t('player_offline_saved_msg') : t('player_offline_fail'));
    } finally {
      setOfflineBusy(false);
    }
  };
  const currentId = usePlayerStore((s) => s.currentSong?.id);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const meta = availabilityMeta(item.availability);
  const isCurrent = currentId === item.id;

  const palette = useArtworkPalette(item.albumArt);
  const glowRef = useRef<HTMLDivElement>(null);
  const washRef = useRef<HTMLDivElement>(null);

  // Smooth palette hand-off: the extracted light field never hard-swaps over
  // the default one — the previous gradient fades out while the new one fades
  // in (800ms), so a slow colour extraction never flashes the background.
  const glowGradient = `radial-gradient(circle at 50% 45%, ${palette.primary}, transparent 60%), radial-gradient(circle at 82% 78%, ${palette.accent}, transparent 55%)`;
  const [glowLayers, setGlowLayers] = useState<{ cur: string; prev: string | null }>({
    cur: glowGradient,
    prev: null,
  });
  useEffect(() => {
    setGlowLayers((p) => (p.cur === glowGradient ? p : { cur: glowGradient, prev: p.cur }));
  }, [glowGradient]);
  useEffect(() => {
    if (!glowLayers.prev) return;
    const id = window.setTimeout(() => setGlowLayers((p) => ({ ...p, prev: null })), 850);
    return () => window.clearTimeout(id);
  }, [glowLayers]);

  useEffect(() => {
    const settle = (scale = 1) => {
      const el = glowRef.current;
      if (el) {
        el.style.transform = `scale(${scale})`;
        el.style.opacity = '0.5';
      }
      // The wash breathes back to its calm resting opacity too — never leave
      // a bright frame parked on a paused / non-current / unsupported card.
      const wash = washRef.current;
      if (wash) wash.style.opacity = '0.4';
    };
    if (!isCurrent) {
      // Another reel owns the beat now — never leave a frozen pulse frame
      // (e.g. scale 1.2 / opacity 0.9) on a card the user can swipe back to.
      settle();
      return;
    }
    // Paused: land on a calm static glow instead of a frozen pulse frame.
    if (!isPlaying) {
      settle();
      return;
    }
    // Respect reduced-motion: static glow, no pulsing.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      settle();
      return;
    }
    const analyser = getAudioAnalyser();
    if (!analyser) {
      // No analyser (unsupported stream / graph not ready) — static fallback.
      settle();
      return;
    }
    const data = new Uint8Array(analyser.frequencyBinCount);
    // --- Beat detection: spectral flux with an adaptive threshold.
    // A fixed "bass rose 1.4x" rule can never fire on loudness-normalised
    // masters (bass bins pin at 255), which made the old detector silent.
    // Instead: sum POSITIVE per-bin deltas over the low/mid range (classic
    // spectral flux), then fire when flux spikes above its own rolling
    // mean + deviation — genre/loudness independent, no false triggers on
    // constant drones.
    const prevBins = new Float32Array(16);
    const fluxHist = new Float32Array(30); // ~1s window at 30fps
    let fluxIdx = 0;
    let fluxCount = 0;
    let raf = 0;
    let pulseAmp = 0;
    let lastPulseAt = -1e9;
    let peak = 0.25; // decaying peak → relative level, so quiet songs stay subtle
    let smoothLevel = 0; // EMA-smoothed energy — no frame-to-frame flicker
    let lastFrame = 0;
    const FPS_INTERVAL = 1000 / 30; // throttle to ~30fps
    const tick = (now: number) => {
      if (now - lastFrame < FPS_INTERVAL) { raf = requestAnimationFrame(tick); return; }
      lastFrame = now;
      analyser.getByteFrequencyData(data);
      // Relative loudness (0..1) against a slowly decaying peak: keeps the
      // motion inside a usable range no matter the master's LUFS.
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += data[i];
      const bass = sum / (8 * 255);
      peak = Math.max(bass, peak * 0.995);
      const level = Math.min(1, bass / Math.max(peak, 0.25));
      // Exponential smoothing (~200ms time constant at 30fps): quiet-to-loud
      // swings stay a slow breath instead of a flicker, per the "smoothed
      // audio energy" contract.
      smoothLevel += (level - smoothLevel) * 0.18;
      // Spectral flux: sum of positive per-bin changes across 16 bins.
      let flux = 0;
      for (let i = 0; i < 16; i++) {
        const v = data[i] / 255;
        const d = v - prevBins[i];
        if (d > 0) flux += d;
        prevBins[i] = v;
      }
      let mean = 0;
      for (let i = 0; i < fluxCount; i++) mean += fluxHist[i];
      mean /= fluxCount || 1;
      let varSum = 0;
      for (let i = 0; i < fluxCount; i++) {
        const d = fluxHist[i] - mean;
        varSum += d * d;
      }
      const std = Math.sqrt(varSum / (fluxCount || 1));
      fluxHist[fluxIdx] = flux;
      fluxIdx = (fluxIdx + 1) % fluxHist.length;
      if (fluxCount < fluxHist.length) fluxCount++;
      // Onset: flux spikes above the adaptive threshold with a cooldown so
      // transient double-triggers can't strobe (max ~4 pulses/s).
      if (
        fluxCount >= 12 &&
        flux > mean + Math.max(1.5 * std, 0.012) &&
        now - lastPulseAt > 240
      ) {
        pulseAmp = 0.09 + Math.min(0.13, level * 0.15);
        lastPulseAt = now;
      }
      // Pulse decays over ~450ms; smoothed level keeps a gentle continuous breath.
      pulseAmp *= 0.78;
      if (pulseAmp < 0.004) pulseAmp = 0;
      const scale = 1 + Math.max(0, (smoothLevel - 0.45) * 0.06) + pulseAmp;
      const opacity = Math.min(0.95, 0.4 + smoothLevel * 0.38 + pulseAmp * 0.5);
      const el = glowRef.current;
      if (el) {
        el.style.transform = `scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
      }
      // The full-screen colour field breathes with the same energy (stays in
      // a narrow 0.40–0.56 band: noticeable as life, never a flash).
      const wash = washRef.current;
      if (wash) wash.style.opacity = (0.4 + smoothLevel * 0.11 + pulseAmp * 0.2).toFixed(3);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isCurrent, isPlaying]);

  // Cinematic idle: fade the center control when the user stops interacting
  // (any pointer/key activity brings it back). Keeps the artwork clean.
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 6000);
    };
    wake();
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);

  const bodyClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    onPlay(item);
  };

  return (
    <div className="absolute inset-0 cursor-pointer select-none" onClick={bodyClick}>
      {/* Pure black stage — guarantees a music-first dark base under any art. */}
      <div className="absolute inset-0 bg-black" />
      {/* Full-screen artwork wash: a 200px proxy copy, heavily blurred and
          drifting slowly (flow-wash) so the whole viewport breathes in the
          song's colours while the poster stays sharp. Missing/broken artwork
          degrades to ArtworkImage's dark gradient placeholder — same
          treatment, no special case. Mounted window is tiny (~3 cards), so
          this is 3 small decodes, never the full-resolution cover. */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div ref={washRef} className="absolute -inset-[8%] opacity-40">
          <ArtworkImage
            src={item.albumArt}
            alt=""
            srcSetWidths={[200]}
            sizes="100vw"
            className="w-full h-full object-cover blur-3xl flow-wash"
            iconSize="w-16 h-16"
          />
        </div>
      </div>
      {/* Bottom fade sits UNDER the card so the artwork stays crisp; it only
          lifts the rail/edge chrome off the colour field. */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/40" />
      {/* Audio-reactive light fields: primary + accent hues from the artwork
          itself (never random per beat). The gradient + blur render once; the
          rAF layer above only scales/fades it — cheap composited updates at
          ~30fps, bass-onset driven. */}
      <div
        ref={glowRef}
        className="absolute inset-0 pointer-events-none will-change-transform"
        style={{
          transform: 'scale(1)',
          opacity: 0.5,
        }}
      >
        {/* Ambient layer: the light field drifts on its own slow phase
            (opposite the artwork wash) so the diffusion reads as layered
            atmosphere, not one rigid blob. Transform-only = composited. */}
        <div className="absolute inset-0 flow-ambient">
          {glowLayers.prev && (
            <div
              className="absolute inset-0 flow-xfade-out"
              style={{ background: glowLayers.prev, filter: 'blur(60px)' }}
            />
          )}
          <div
            className="absolute inset-0 flow-xfade-in"
            style={{ background: glowLayers.cur, filter: 'blur(60px)' }}
          />
        </div>
      </div>
      {/* Card + caption: the card centers in the content area (header clears
          on top, mini-player/nav below) and the track meta rides INSIDE it
          as a floating glass overlay — short-form reel style. */}
      <div
        style={{ paddingTop: topPad }}
        className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 pb-10"
      >
        <div
          style={cardCap ? { width: `min(94vw, 78dvh, ${cardCap}px)` } : undefined}
          className="relative flex flex-col w-[min(94vw,78dvh,calc(100dvh_-_168px))] aspect-square max-w-full max-h-full mx-auto rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-black/70 bg-zinc-950/30 backdrop-blur-2xl pb-3"
        >
          {/* Restrained reflection: a single hairline highlight along the top
              edge — the only "shine" in the frozen-glass treatment. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          <div className="relative flex-grow flex items-center justify-center min-h-0">
            <ArtworkImage
              src={item.albumArt}
              alt={item.title}
              fit="contain"
              retryable
              retryLabel={t('reels_retry')}
              srcSetWidths={[400, 800]}
              sizes="(max-width: 640px) 94vw, 78vh"
              className="max-h-full max-w-full object-cover rounded-lg"
              iconSize="w-16 h-16"
              data-poster="1"
            />
          </div>
          {/* Glassmorphism caption stacked below the artwork. */}
          <div className="p-4 bg-zinc-950/85 backdrop-blur-md space-y-1.5 rounded-2xl">
            {(item.reasons.length > 0 || item.discovery) && (
              <div
                className="flex flex-wrap gap-1.5"
                role="note"
                aria-label={t('reels_why_this_song')}
                title={t('reels_why_this_song')}
              >
                {showDiscoveryBadge && item.discovery && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 border border-emerald-400/50 shadow-sm shadow-black/60 backdrop-blur-sm">
                    {t('reels_discovery_badge')}
                  </span>
                )}
                {item.reasons.map((r) => (
                  <span
                    key={r}
                    className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/25 text-primary border border-primary/40 shadow-sm shadow-black/60 backdrop-blur-sm"
                  >
                    {r}
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg md:text-xl font-bold leading-tight truncate">
                  {item.title}
                </h2>
                <p className="text-sm text-zinc-300 truncate">{item.artist}</p>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono shrink-0">
                {item.duration ? <span>{fmtDur(item.duration)}</span> : null}
                {!meta.canPlay && (
                  <span className="px-1.5 py-0.5 rounded bg-white/10 border border-white/20 font-sans font-semibold text-zinc-300">
                    {t(meta.badgeKey as 'reels_badge_unavailable')}
                  </span>
                )}
              </div>
            </div>
            {item.source && (
              <p className="text-[10px] uppercase tracking-widest text-zinc-500 truncate">
                {item.source}
              </p>
            )}
          </div>
          {/* Action rail — frosted glass pill docked on the right edge of the
              artwork. pointer-events-auto re-enables hit-testing under the
              pointer-events-none centering layer. */}
          <div className="pointer-events-auto absolute right-3 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-3 rounded-full bg-black/45 backdrop-blur-md border border-white/10 p-2 shadow-lg shadow-black/40">
            <button
              onClick={() => onLike(item)}
              aria-label={t(liked ? 'reels_unlike' : 'reels_like')}
              aria-pressed={liked}
              title={t(liked ? 'reels_unlike' : 'reels_like')}
              className={cn(
                'group relative w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border transition-all hover:scale-110 active:scale-95',
                liked
                  ? 'bg-primary/90 border-primary text-black shadow-[0_0_18px_color-mix(in_srgb,var(--accent)_55%,transparent)]'
                  : 'bg-black/45 border-white/20 text-white hover:bg-black/65 hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] hover:shadow-[0_0_12px_color-mix(in_srgb,var(--accent)_45%,transparent)]',
              )}
            >
              <Heart className={cn('w-6 h-6', liked && 'fill-current')} />
              <span className="pointer-events-none absolute right-full mr-2 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-black/90 border border-white/15 px-2 py-1 text-[10px] font-semibold text-zinc-200 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block">
                {t(liked ? 'reels_unlike' : 'reels_like')}
              </span>
            </button>
            <button
              onClick={handleShare}
              aria-label={t('reels_share')}
              title={t('reels_share')}
              className="group relative w-12 h-12 rounded-full flex items-center justify-center bg-black/45 backdrop-blur-md border border-white/20 text-white hover:bg-black/65 hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] hover:shadow-[0_0_12px_color-mix(in_srgb,var(--accent)_45%,transparent)] hover:scale-110 transition-all active:scale-95"
            >
              {shareState === 'idle' ? (
                <Share2 className="w-6 h-6" />
              ) : (
                <Check className="w-6 h-6 text-primary" />
              )}
              <span className="pointer-events-none absolute right-full mr-2 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-black/90 border border-white/15 px-2 py-1 text-[10px] font-semibold text-zinc-200 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block">
                {t('reels_share')}
              </span>
            </button>
            <button
              onClick={handleSaveOffline}
              disabled={offlineBusy}
              aria-label={offlineSaved ? t('reels_offline_saved') : t('reels_offline_save')}
              title={offlineSaved ? t('reels_offline_saved') : t('reels_offline_save')}
              className={cn(
                'group relative w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border transition-all hover:scale-110 active:scale-95 disabled:opacity-60',
                offlineSaved
                  ? 'bg-primary/90 border-primary text-black shadow-[0_0_18px_color-mix(in_srgb,var(--accent)_55%,transparent)]'
                  : 'bg-black/45 border-white/20 text-white hover:bg-black/65 hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] hover:shadow-[0_0_12px_color-mix(in_srgb,var(--accent)_45%,transparent)]',
              )}
            >
              {offlineBusy ? (
                <RefreshCw className="w-6 h-6 animate-spin" />
              ) : offlineSaved ? (
                <Check className="w-6 h-6" />
              ) : (
                <Download className="w-6 h-6" />
              )}
              <span className="pointer-events-none absolute right-full mr-2 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-black/90 border border-white/15 px-2 py-1 text-[10px] font-semibold text-zinc-200 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block">
                {offlineSaved ? t('reels_offline_saved') : t('reels_offline_save')}
              </span>
            </button>
            <button
              onClick={() => onHide(item)}
              aria-label={t('reels_not_interested')}
              title={t('reels_not_interested')}
              className="group relative w-12 h-12 rounded-full flex items-center justify-center bg-black/45 backdrop-blur-md border border-white/20 text-white hover:bg-black/65 hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] hover:shadow-[0_0_12px_color-mix(in_srgb,var(--accent)_45%,transparent)] hover:scale-110 transition-all active:scale-95"
            >
              <Ban className="w-6 h-6" />
              <span className="pointer-events-none absolute right-full mr-2 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-black/90 border border-white/15 px-2 py-1 text-[10px] font-semibold text-zinc-200 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block">
                {t('reels_not_interested')}
              </span>
            </button>
            <button
              onClick={() => onQueue(item)}
              aria-label={t(queued ? 'reels_in_queue' : 'reels_add_queue')}
              aria-pressed={queued}
              title={t(queued ? 'reels_in_queue' : 'reels_add_queue')}
              className={cn(
                'group relative w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border transition-all hover:scale-110 active:scale-95',
                queued
                  ? 'bg-primary/90 border-primary text-black shadow-[0_0_18px_color-mix(in_srgb,var(--accent)_55%,transparent)]'
                  : 'bg-black/45 border-white/20 text-white hover:bg-black/65 hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] hover:shadow-[0_0_12px_color-mix(in_srgb,var(--accent)_45%,transparent)]',
              )}
            >
              {queued ? <Check className="w-6 h-6" /> : <ListPlus className="w-6 h-6" />}
              <span className="pointer-events-none absolute right-full mr-2 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-black/90 border border-white/15 px-2 py-1 text-[10px] font-semibold text-zinc-200 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block">
                {t(queued ? 'reels_in_queue' : 'reels_add_queue')}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Center play/pause (only honest states — never a dead button). Fades
          out after a moment of inactivity so the artwork stays cinematic —
          any pointer/key activity (or hover) brings it back with a scale. */}
      <div
        className={cn(
          'absolute inset-0 z-10 flex items-center justify-center pointer-events-none transition-opacity duration-700',
          idle && 'opacity-0',
        )}
      >
        {meta.canPlay ? (
          <button
            onClick={() => onPlay(item)}
            aria-label={t(isCurrent && isPlaying ? 'reels_pause' : 'reels_play')}
            className={cn(
              'pointer-events-auto hover:scale-110 w-20 h-20 rounded-full flex items-center justify-center border transition-all active:scale-95 backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
              idle && 'pointer-events-none',
              isCurrent && isPlaying
                ? 'bg-white/25 border-white/50 text-white'
                : 'bg-black/50 border-white/30 text-white hover:bg-black/70',
            )}
          >
            {isCurrent && isPlaying ? (
              <Pause className="w-9 h-9 fill-current" />
            ) : (
              <Play className="w-9 h-9 fill-current ml-1" />
            )}
          </button>
        ) : (
          <div className={cn('pointer-events-auto px-4 py-2 rounded-full bg-black/65 border border-white/25 text-sm font-semibold text-zinc-300 backdrop-blur-md', idle && 'pointer-events-none')}>
            {t('reels_badge_unavailable')}
          </div>
        )}
      </div>
    </div>
  );
});

export function ReelsPage() {
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  const selectedLanguages = useSettingsStore((s) => s.selectedLanguages);
  const lang = useMemo(() => {
    const active = MUSIC_LANGUAGES.filter((l) => selectedLanguages.includes(l.id));
    return (active[0] || MUSIC_LANGUAGES[0]).id;
  }, [selectedLanguages]);

  const [items, setItems] = useState<ReelFeedItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [personalized, setPersonalized] = useState<boolean | null>(null);
  const [mood, setMood] = useState<string | null>(null);
  const [moods, setMoods] = useState<{ id: string; label: string }[]>(DEFAULT_MOODS);
  const [loading, setLoading] = useState(true);
  // True when the feed fetch failed outright (timeout / offline / 5xx).
  // Distinct from `items.length === 0`, which means a legitimately empty feed.
  const [feedError, setFeedError] = useState(false);
  const [viewH, setViewH] = useState(0);
  const [headerH, setHeaderH] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const seedRef = useRef(nextSeed());
  const loadSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  // Opaque server cursor for the next feed page; null = exhausted/fresh.
  const cursorRef = useRef<string | null>(null);
  const loadingMoreRef = useRef(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const impressionedRef = useRef<Set<string>>(new Set());
  const skippedRef = useRef<Set<string>>(new Set());
  const lastActiveRef = useRef<{ feedId: string; at: number } | null>(null);
  const eventQueueRef = useRef<ReelQueuedEvent[]>([]);
  const userPlayedRef = useRef(false);
  const switchInFlightRef = useRef(false);
  // The feed-song the continuous effect LAST asked the player to load —
  // lets the sync effect tell "our own switch resolving" apart from a
  // genuine player-driven advance (finished track / mini-player next).
  const issuedIdRef = useRef<string | null>(null);
  const discoverySeenRef = useRef<Set<string>>(new Set());

  // Exact full-screen height: the visible height of the surrounding <main>,
  // measured so the bottom stack (mini player + nav) never overlaps and the
  // first reel always starts flush under the mood chips.
  useLayoutEffect(() => {
    const main = rootRef.current?.closest('main');
    if (!main) return;
    const apply = () => setViewH(main.clientHeight);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(main);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    let last = -Infinity;
    const apply = () => {
      const h = el.offsetHeight;
      if (Math.abs(h - last) > 4) {
        last = h;
        setHeaderH(h);
      }
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  const flushEvents = useCallback(async () => {
    const queue = eventQueueRef.current;
    if (queue.length === 0) return;
    eventQueueRef.current = [];
    const { token, authFetch } = useAuthStore.getState();
    if (!token) return;
    try {
      for (const batch of chunkEvents(queue, 25)) {
        const res = await authFetch('/discovery/events', {
          method: 'POST',
          body: JSON.stringify({ events: batch }),
        });
        if (!res.ok) break;
      }
    } catch {
      // Analytics must never break the feed.
    }
  }, []);

  const queueEvent = useCallback(
    (event: ReelQueuedEvent) => {
      if (!useAuthStore.getState().token) return; // anonymous events can't be recorded
      eventQueueRef.current = pushReelEvent(eventQueueRef.current, event);
      if (eventQueueRef.current.length >= 5) void flushEvents();
    },
    [flushEvents],
  );

  // Discovery streak: every distinct gem the user engages with (plays,
  // likes, queues) counts; celebrating every3rd keeps exploration rewarding
  // without nagging. Resets with each new feed like the impression set.
  const countDiscovery = useCallback(
    (item: ReelFeedItem) => {
      if (item.discovery !== true) return;
      const seen = discoverySeenRef.current;
      if (seen.has(item.feedId)) return;
      seen.add(item.feedId);
      if (shouldCelebrateDiscovery(seen.size)) {
        toast(t('reels_discovery_streak', { n: seen.size }));
      }
    },
    [t],
  );

  // Re-fetch when auth state flips (login/logout) — the feed itself reads
  // the latest token at call time; this selector just drives the effect.
  const authToken = useAuthStore((s) => s.token);

  const load = useCallback(
    async (moodId: string | null) => {
      const seq = ++loadSeqRef.current;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLoading(true);
      try {
        const res = await getReelFeed({
          mood: moodId || undefined,
          lang,
          limit: 20,
          seed: seedRef.current,
          signal: ctrl.signal,
          // Without this the backend's OptionalJwt guard serves the plain
          // anonymous chart feed and the algorithm never personalizes.
          token: useAuthStore.getState().token,
        });
        if (seq !== loadSeqRef.current) return; // stale response guard
        setItems(res.items);
        cursorRef.current = typeof res.nextCursor === 'string' && res.nextCursor ? res.nextCursor : null;
        setPersonalized(typeof res.personalized === 'boolean' ? res.personalized : null);
        setActiveIndex(0);
        impressionedRef.current = new Set();
        skippedRef.current = new Set();
        discoverySeenRef.current = new Set();
        lastActiveRef.current = null;
        switchInFlightRef.current = false;
        setFeedError(false);
      } catch {
        // Superseded (newer mood/refresh) or unmounted abort — stay silent.
        if (seq !== loadSeqRef.current || ctrl.signal.aborted) return;
        setFeedError(true);
        toast(t('reels_feed_error'));
      } finally {
        if (seq === loadSeqRef.current) setLoading(false);
      }
    },
    [lang, t],
  );

  useEffect(() => {
    void load(mood);
    return () => {
      abortRef.current?.abort();
    };
  }, [mood, load, authToken]);

  // Continuation: fetch the next cursor page and append (deduped by
  // feedId). Guarded by loadingMoreRef so rapid scrolling can't fire
  // parallel requests; a stale seq (mood switch mid-flight) aborts the merge.
  const loadMore = useCallback(async () => {
    const cursor = cursorRef.current;
    if (!cursor || loadingMoreRef.current) return;
    const seq = loadSeqRef.current; // page belongs to the current feed session
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const res = await getReelFeed({
        cursor,
        limit: 20,
        signal: undefined,
        token: useAuthStore.getState().token,
      });
      if (seq !== loadSeqRef.current) return; // mood switched mid-flight
      cursorRef.current = typeof res.nextCursor === 'string' && res.nextCursor ? res.nextCursor : null;
      if (res.items.length > 0) {
        setItems((prev) => appendFeedItems(prev, res.items).items);
      }
      // Short page / no cursor → exhausted; keep null so the effect idles.
      if (!cursorRef.current) return;
    } catch {
      // Silent: continuation is best-effort; the existing page stays usable.
      if (seq === loadSeqRef.current) cursorRef.current = null;
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [mood]);

  // Fetch more when the user nears the end of what's loaded.
  useEffect(() => {
    if (feedError || loading || items.length === 0) return;
    if (!cursorRef.current) return;
    if (activeIndex >= items.length - 3) {
      void loadMore();
    }
  }, [activeIndex, items.length, loadMore, loading, feedError]);

  // Moods list (backend of record; static fallback keeps chips usable).
  useEffect(() => {
    let alive = true;
    getAvailableMoods()
      .then((list: any) => {
        if (alive && Array.isArray(list) && list.length > 0) {
          setMoods(
            list.map((m: any) => ({
              id: String(m?.id || ''),
              label: String(m?.label || m?.id || ''),
            })).filter((m) => m.id),
          );
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // Active detection: the section covering >55% of the scroller wins.
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root || items.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        let best = -1;
        let bestRatio = 0;
        for (const e of entries) {
          if (!e.isIntersecting || e.intersectionRatio < bestRatio) continue;
          const idx = Number((e.target as HTMLElement).dataset.reelIndex);
          if (Number.isFinite(idx)) {
            best = idx;
            bestRatio = e.intersectionRatio;
          }
        }
        if (best >= 0 && bestRatio >= 0.55) {
          setActiveIndex((prev) => (prev === best ? prev : best));
        }
      },
      { root, threshold: [0.55, 0.75] },
    );
    root.querySelectorAll('[data-reel-index]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items.length, viewH]);

  // Impression/skip accounting on every active change.
  useEffect(() => {
    const item = items[activeIndex];
    const now = Date.now();
    const prev = lastActiveRef.current;
    if (prev && (!item || prev.feedId !== item.feedId)) {
      const dwell = now - prev.at;
      if (dwell < 1500 && !skippedRef.current.has(prev.feedId)) {
        skippedRef.current.add(prev.feedId);
        const prevItem = items.find((i) => i.feedId === prev.feedId);
        // trackId must be the real track id — feedIds are `f_<hash>` with no
        // `|`, so the old split('|') stored the feedId itself and broke the
        // backend's skipped-ids repeat handling.
        queueEvent({ trackId: prevItem?.id || '', eventType: 'skip', feedId: prev.feedId, mood: mood || undefined, dwellMs: dwell, title: prevItem?.title, artist: prevItem?.artist, discovery: prevItem?.discovery === true });
      }
    }
    lastActiveRef.current = item ? { feedId: item.feedId, at: now } : null;
    if (item && !impressionedRef.current.has(item.feedId)) {
      impressionedRef.current.add(item.feedId);
      queueEvent({ trackId: item.id, eventType: 'impression', feedId: item.feedId, mood: mood || undefined, dwellMs: 0, title: item.title, artist: item.artist, discovery: item.discovery === true });
    }
  }, [activeIndex, items, mood, queueEvent]);

  // Continuous playback: once the user pressed play inside Reels, swiping
  // moves the song with the card — but only for playable items and never
  // hijacking playback that started elsewhere or is explicitly paused.
  // switchInFlight lets a fast second swipe retarget an in-progress load
  // (the player's loadSeq keeps only the latest one).
  useEffect(() => {
    if (!userPlayedRef.current) return;
    const item = items[activeIndex];
    if (!item) return;
    if (!availabilityMeta(item.availability).canPlay) return;
    const st = usePlayerStore.getState();
    if (!st.currentSong) return;
    const feedIds = new Set(items.map((i) => i.id));
    if (!feedIds.has(st.currentSong.id)) {
      switchInFlightRef.current = false;
      return; // playback came from outside this feed
    }
    if (st.currentSong.id === item.id) {
      switchInFlightRef.current = false;
      return;
    }
    const inFlight = st.isLoadingAudio && switchInFlightRef.current;
    if (!st.isPlaying && !inFlight) return; // paused or idle — don't hijack
    switchInFlightRef.current = true;
    issuedIdRef.current = item.id;
    st.setQueue(feedSongs(items, mood));
    void st.setCurrentSong(reelItemToSong(item, mood));
    queueEvent({ trackId: item.id, eventType: 'play', feedId: item.feedId, mood: mood || undefined, dwellMs: 0, title: item.title, artist: item.artist, discovery: item.discovery === true });
  }, [activeIndex, items, mood, queueEvent]);

  // Periodic analytics flush.
  useEffect(() => {
    const timer = setInterval(() => void flushEvents(), 5000);
    return () => {
      clearInterval(timer);
      void flushEvents();
    };
  }, [flushEvents]);

  const mounted = useMemo(
    () => new Set(activeWindow(activeIndex, items.length, 1)),
    [activeIndex, items.length],
  );

  const scrollToIndex = useCallback(
    (idx: number) => {
      const root = scrollerRef.current;
      if (!root) return;
      const el = root.querySelector(`[data-reel-index="${idx}"]`);
      el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    },
    [reducedMotion],
  );

  // Keyboard navigation: Arrow/Page keys move the feed (Space already
  // toggles playback via the app-wide handler).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        const next = Math.min(items.length - 1, activeIndex + 1);
        if (next !== activeIndex) scrollToIndex(next);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        const prev = Math.max(0, activeIndex - 1);
        if (prev !== activeIndex) scrollToIndex(prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, items.length, scrollToIndex]);

  // Follow-session: once ANY feed song is actually playing here (card tap,
  // Space, mini-player resume after reload), swipes and track-finishes move
  // the music with the reel. Outside-the-feed playback never sets this, and
  // the effect below double-checks the song belongs to this feed anyway.
  const currentSongId = usePlayerStore((s) => s.currentSong?.id);
  const isPlayingNow = usePlayerStore((s) => s.isPlaying);
  useEffect(() => {
    if (!isPlayingNow || !currentSongId) return;
    if (items.some((x) => x.id === currentSongId)) userPlayedRef.current = true;
  }, [isPlayingNow, currentSongId, items]);

  // A swipe-issued load has landed (or playback moved on): release the
  // in-flight latch so player-driven advances become visible to the sync
  // effect below. Without this the latch would stick — nothing else in the
  // continuous effect re-runs on song change.
  useEffect(() => {
    if (switchInFlightRef.current && issuedIdRef.current && currentSongId === issuedIdRef.current) {
      switchInFlightRef.current = false;
    }
  }, [currentSongId]);

  // Player-driven advance (reel finished -> player auto-next, or
  // mini-player next/prev inside the feed queue): keep the VISIBLE card
  // glued to the song that is actually sounding. switchInFlight guards the
  // opposite direction: during a swipe, activeIndex moves BEFORE the new
  // song resolves — without it this effect would scroll back mid-load.
  useEffect(() => {
    if (!userPlayedRef.current || !currentSongId || switchInFlightRef.current) return;
    const idx = items.findIndex((x) => x.id === currentSongId);
    if (idx < 0 || idx === activeIndex) return;
    scrollToIndex(idx);
  }, [currentSongId, items, activeIndex, scrollToIndex]);

  const onPlay = useCallback(
    (item: ReelFeedItem) => {
      const meta = availabilityMeta(item.availability);
      if (!meta.canPlay) {
        toast(t('reels_cannot_play'));
        return;
      }
      const st = usePlayerStore.getState();
      // Intent recorded BEFORE the toggle fast-path: resuming the same song
      // inside Reels (restored session) must still make swipes follow.
      userPlayedRef.current = true;
      if (st.currentSong?.id === item.id) {
        st.togglePlay();
        return;
      }
      void st.playSong(reelItemToSong(item, mood), feedSongs(items, mood), false);
      queueEvent({ trackId: item.id, eventType: 'play', feedId: item.feedId, mood: mood || undefined, dwellMs: 0, title: item.title, artist: item.artist, discovery: item.discovery === true });
      countDiscovery(item);
    },
    [items, mood, queueEvent, countDiscovery, t],
  );

  const onLike = useCallback(
    (item: ReelFeedItem) => {
      const wasLiked = useLibraryStore.getState().isLiked(item.id);
      useLibraryStore.getState().toggleLike(item.id);
      queueEvent({
        trackId: item.id,
        eventType: wasLiked ? 'unlike' : 'like',
        feedId: item.feedId,
        mood: mood || undefined,
        title: item.title,
        artist: item.artist,
        discovery: item.discovery === true,
      });
      if (!wasLiked) countDiscovery(item);
      toast(wasLiked ? t('reels_unliked') : t('reels_liked'));
    },
    [mood, queueEvent, countDiscovery, t],
  );

  const onHide = useCallback(
    (item: ReelFeedItem) => {
      const idx = items.findIndex((x) => x.feedId === item.feedId);
      const next = items.filter((x) => x.feedId !== item.feedId);
      setItems(next);
      if (idx === activeIndex) setActiveIndex(Math.min(activeIndex, Math.max(0, next.length - 1)));
      else if (idx >= 0 && idx < activeIndex) setActiveIndex(activeIndex - 1);
      queueEvent({
        trackId: item.id,
        eventType: 'not_interested',
        feedId: item.feedId,
        mood: mood || undefined,
        title: item.title,
        artist: item.artist,
        discovery: item.discovery === true,
      });
      const restore = () => {
        setItems((prev) => {
          if (prev.some((x) => x.feedId === item.feedId)) return prev;
          const out = [...prev];
          out.splice(Math.min(idx, out.length), 0, item);
          return out;
        });
        queueEvent({
          trackId: item.id,
          eventType: 'undo_not_interested',
          feedId: item.feedId,
          mood: mood || undefined,
          title: item.title,
          artist: item.artist,
          discovery: item.discovery === true,
        });
      };
      toast(t('reels_hidden'), { label: t('reels_undo'), onClick: restore });
    },
    [items, activeIndex, mood, queueEvent, t],
  );

  const onQueue = useCallback(
    (item: ReelFeedItem) => {
      if (!availabilityMeta(item.availability).canPlay) {
        toast(t('reels_cannot_play'));
        return;
      }
      usePlayerStore.getState().addToQueue(reelItemToSong(item, mood));
      queueEvent({ trackId: item.id, eventType: 'queue', feedId: item.feedId, mood: mood || undefined, title: item.title, artist: item.artist, discovery: item.discovery === true });
      countDiscovery(item);
      toast(t('reels_in_queue'));
    },
    [mood, queueEvent, countDiscovery, t],
  );

  const activeItem = items[activeIndex];
  const showSkeleton = loading && items.length === 0;
  // Keep a real gap between the measured header stack and the card top — the
  // optional hint banner (login / cold-start) otherwise ends up flush against
  // the artwork. Cap the card width to the exact remaining viewport height so
  // it stays square even when the mini-player footer shrinks the scroller.
  const topPad = headerH ? Math.max(128, headerH + 16) : 128;
  const cardCap = viewH ? Math.max(280, viewH - (topPad + 40)) : 0;
  // Mixed bucket feeds make the gem badge informative; a fresh user's
  // entirely-discovery feed would turn it into wallpaper, so skip it there.
  const mixedBuckets = useMemo(
    () => items.some((i) => i.bucket !== undefined && i.bucket !== 'discovery'),
    [items],
  );

  return (
    <div
      ref={rootRef}
      className="relative w-full overflow-hidden bg-black text-white"
      style={{ height: viewH ? `${viewH}px` : '100dvh' }}
    >
      {/* Header + mood chips */}
      <div ref={headerRef} className="absolute top-0 inset-x-0 z-20 bg-gradient-to-b from-black/85 via-black/45 to-transparent pt-5 pb-5">
        <div className="flex items-center justify-between px-4 gap-3">
          <h1 className="text-lg font-bold tracking-tight">{t('reels_title')}</h1>
          <button
            onClick={() => {
              seedRef.current = nextSeed();
              void load(mood);
            }}
            disabled={loading}
            aria-label={t('reels_refresh')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold hover:bg-white/20 transition-all disabled:opacity-50"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
            {t('reels_refresh')}
          </button>
        </div>
        <div className="mt-2.5 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => setMood(null)}
            aria-pressed={mood === null}
              className={cn(
                'shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all',
                mood === null
                  ? 'bg-primary text-black border-primary shadow-[0_0_16px_color-mix(in_srgb,var(--accent)_50%,transparent)] scale-[1.03]'
                  : 'bg-black/45 text-zinc-200 border-white/15 hover:bg-black/65',
              )}
            >
              {t('reels_mood_all')}
          </button>
          {moods.map((m) => (
            <button
              key={m.id}
              onClick={() => setMood(m.id === mood ? null : m.id)}
              aria-pressed={mood === m.id}
              className={cn(
                'shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all',
                mood === m.id
                  ? 'bg-primary text-black border-primary shadow-[0_0_16px_color-mix(in_srgb,var(--accent)_50%,transparent)] scale-[1.03]'
                  : 'bg-black/45 text-zinc-200 border-white/15 hover:bg-black/65',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        {/* Anonymous feed reminder: without a session the backend serves the
            generic trending pool — say so instead of silently under-serving. */}
        {!authToken && (
          <div className="px-4 mt-2.5">
            <button
              onClick={() => useNavStore.getState().go('profile')}
              className="w-full rounded-full bg-amber-400/15 border border-amber-300/30 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/25 transition-all"
            >
              {t('reels_login_hint')}
            </button>
          </div>
        )}
        {/* Logged in but cold: the algorithm exists but has nothing to learn
            from yet — say exactly what unlocks the mixed feed. */}
        {authToken && personalized === false && (
          <div className="px-4 mt-2.5">
            <div className="w-full rounded-full bg-emerald-400/15 border border-emerald-300/30 px-3 py-1.5 text-xs font-semibold text-emerald-200 text-center">
              {t('reels_cold_hint')}
            </div>
          </div>
        )}
      </div>

      {/* Feed scroller */}
      <div
        ref={scrollerRef}
        aria-busy={loading}
        className="h-full w-full overflow-y-auto overscroll-contain snap-y snap-mandatory"
      >
        {/* Mood switch / refresh: keep the old cards in place (no layout
            jump) and veil them with a shimmer instead of an abrupt swap. */}
        {loading && !showSkeleton && items.length > 0 && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 pointer-events-none"
            aria-hidden="true"
          >
            <div className="w-14 h-14 rounded-2xl shimmer border border-white/10 shadow-2xl" />
          </div>
        )}
        {showSkeleton && (
          <div className="h-full flex flex-col items-center justify-center gap-5 px-8" aria-hidden="true">
            <div className="w-[min(78vw,46dvh)] aspect-square rounded-2xl shimmer border border-white/5" />
            <div className="space-y-2.5 w-full max-w-[320px]">
              <div className="h-3 w-24 rounded-full shimmer" />
              <div className="h-4 w-48 rounded-full shimmer" />
              <div className="h-3 w-32 rounded-full shimmer" />
            </div>
          </div>
        )}

        {!showSkeleton && !loading && feedError && items.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center" role="alert">
            <WifiOff className="w-9 h-9 text-zinc-500" />
            <p className="text-lg font-semibold text-zinc-200">{t('reels_feed_error')}</p>
            <p className="text-sm text-zinc-400">{t('reels_feed_error_hint')}</p>
            <button
              onClick={() => void load(mood)}
              className="mt-2 flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-black text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <RefreshCw className="w-4 h-4" />
              {t('reels_retry')}
            </button>
          </div>
        )}

        {!showSkeleton && items.length === 0 && !feedError && (
          <div className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="text-lg font-semibold text-zinc-200">{t('reels_empty')}</p>
            <p className="text-sm text-zinc-400">{t('reels_empty_hint')}</p>
            <button
              onClick={() => {
                seedRef.current = nextSeed();
                void load(mood);
              }}
              className="mt-2 flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-black text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <RefreshCw className="w-4 h-4" />
              {t('reels_refresh')}
            </button>
          </div>
        )}

        {items.map((item, i) => (
          <section
            key={item.feedId}
            data-reel-index={i}
            className="relative w-full snap-start snap-stop-always reel-enter"
            style={{ height: viewH ? `${viewH}px` : '100dvh' }}
            aria-label={`${item.title} — ${item.artist}`}
          >
            {mounted.has(i) ? (
              <ReelCard
                item={item}
                onPlay={onPlay}
                onLike={onLike}
                onHide={onHide}
                onQueue={onQueue}
                showDiscoveryBadge={mixedBuckets}
                cardCap={cardCap}
                topPad={topPad}
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-black to-zinc-900" />
            )}
          </section>
        ))}
      </div>

      {/* Screen-reader announcement of the centered reel */}
      <div className="sr-only" aria-live="polite">
        {activeItem ? `${activeItem.title} — ${activeItem.artist}` : ''}
      </div>
    </div>
  );
}
