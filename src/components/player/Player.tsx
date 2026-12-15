import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Repeat, Shuffle, ChevronDown, ListMusic, Loader2, Music, Heart, Plus, Share2, Check, Timer, X, Download, Cast } from 'lucide-react';
import { usePlayerStore, resolvePlayableUrl, isCastAvailable } from '../../hooks/usePlayerStore';
import { useLibraryStore } from '../../hooks/useLibraryStore';
import { useSettingsStore } from '../../hooks/useSettingsStore';
import { resolveSongVisualTheme } from './songVisualTheme';
import { SongMandalaArtwork } from './SongMandalaArtwork';
import { GoldOrnamentalMandala } from './GoldOrnamentalMandala';
import { MoodAdaptiveMandalaVisualizer } from './MoodAdaptiveMandalaVisualizer';
import { DynamicMoodMandala } from './DynamicMoodMandala';
import { formatArtist, formatCompactArtist, cleanSongTitle } from '../../utils/format';
import { ArtworkImage } from '../ui/ArtworkImage';
import { motion } from 'framer-motion';
import LyricsModal from '../lyrics/LyricsModal';
import { QueueDrawer } from './QueueDrawer';
import { toast } from '../../hooks/useToastStore';
import { useT } from '../../i18n/useT';
import { coverFor } from '../../utils/artwork';
import { cn } from '../../utils/cn';
import { useNavStore } from '../../hooks/useNavStore';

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

function createFlowerBadgePath(cx: number, cy: number, petals = 8, innerR = 36, outerR = 44.5): string {
  let d = '';
  const step = (Math.PI * 2) / petals;

  for (let i = 0; i < petals; i++) {
    const startAngle = i * step;
    const midAngle = startAngle + step * 0.5;
    const endAngle = (i + 1) * step;

    const pStartX = cx + innerR * Math.cos(startAngle);
    const pStartY = cy + innerR * Math.sin(startAngle);

    const pEndX = cx + innerR * Math.cos(endAngle);
    const pEndY = cy + innerR * Math.sin(endAngle);

    const leftShoulderAngle = startAngle + step * 0.22;
    const rightShoulderAngle = startAngle + step * 0.78;
    const shoulderR = outerR * 0.96;

    const c1x = cx + shoulderR * Math.cos(leftShoulderAngle);
    const c1y = cy + shoulderR * Math.sin(leftShoulderAngle);

    const tipX = cx + outerR * Math.cos(midAngle);
    const tipY = cy + outerR * Math.sin(midAngle);

    const c2x = cx + shoulderR * Math.cos(rightShoulderAngle);
    const c2y = cy + shoulderR * Math.sin(rightShoulderAngle);

    if (i === 0) {
      d += `M ${pStartX.toFixed(2)} ${pStartY.toFixed(2)} `;
    }

    d += `C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${tipX.toFixed(2)} ${tipY.toFixed(2)}, ${tipX.toFixed(2)} ${tipY.toFixed(2)} `;
    d += `C ${tipX.toFixed(2)} ${tipY.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${pEndX.toFixed(2)} ${pEndY.toFixed(2)} `;
  }

  return d + 'Z';
}

function WavyPlayButton({
  playing,
  loading,
  onToggle,
}: {
  playing: boolean;
  loading: boolean;
  onToggle: (e: React.MouseEvent) => void;
  sizeClass?: string;
  iconClass?: string;
}) {
  const flowerPath = useMemo(
    () => createFlowerBadgePath(50, 50, 8, 36, 44.5),
    []
  );

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={playing ? 'Pause' : 'Play'}
      className={`flower-play-btn ${playing ? 'is-playing' : ''}`}
    >
      <svg
        viewBox="0 0 100 100"
        className="flower-play-bg"
        aria-hidden="true"
      >
        <path d={flowerPath} fill="#ffffff" />
      </svg>

      <span className="flower-play-glyph" aria-hidden="true">
        {loading ? (
          <Loader2 className="w-5 h-5 text-black animate-spin" />
        ) : playing ? (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="#141414">
            <rect x="6.5" y="5" width="3.5" height="14" rx="1.5" />
            <rect x="14" y="5" width="3.5" height="14" rx="1.5" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="#141414">
            <path d="M8.5 5.8c0-.7.7-1.1 1.3-.8l10.2 6.2c.6.3.6 1.2 0 1.6L9.8 19.6c-.6.4-1.3-.1-1.3-.8V5.8z" />
          </svg>
        )}
      </span>
    </button>
  );
}

export const MiniPlayer = ({ onExpand }: { onExpand: () => void }) => {
  const { currentSong, isPlaying, isLoadingAudio, togglePlay, nextSong, prevSong, progress, currentTime, duration, setProgress, shuffle, repeat, volume, toggleShuffle, toggleRepeat, setVolume, casting } = usePlayerStore();
  const { toggleLike, isLiked } = useLibraryStore();
  const [showMiniLyrics, setShowMiniLyrics] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState<number>(0);
  const touchX = useRef<number | null>(null);
  const scrubbing = useRef(false);
  const t = useT();

  if (!currentSong) return null;

  const liked = isLiked(currentSong.id);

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
      className="mx-3 md:mx-6 mb-2 rounded-[28px] bg-surface/95 backdrop-blur-xl border border-border/50 shadow-2xl cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none overflow-hidden relative"
    >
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
        className="absolute top-0 left-0 right-0 h-1.5 bg-white/10 cursor-pointer touch-none select-none group z-20"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="absolute left-0 top-0 h-full bg-primary shadow-[0_0_12px_var(--accent,#1db954)] transition-[width] duration-150 ease-linear"
          style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-md opacity-0 group-hover:opacity-100 group-hover:scale-125 transition-all pointer-events-none"
          style={{ left: `calc(${Math.max(0, Math.min(100, progress))}% - 7px)` }}
        />
      </div>

      <div className="flex items-center justify-between px-4 py-3 gap-4">
        {/* Left: artwork + track info */}
        <div className="flex items-center gap-3 min-w-0 flex-1 max-w-[32%]">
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
          <div className="absolute inset-[6px] shadow-[0_0_15px_rgba(255,180,0,0.35)] rounded-full overflow-hidden">
            <ArtworkImage
              src={coverFor(currentSong)}
              alt=""
              className="w-full h-full rounded-full object-cover"
              iconSize="w-4 h-4"
            />
          </div>
        </div>

        {/* Track info */}
        <div className="flex-1 min-w-0 overflow-hidden flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <div className="text-primary font-medium truncate text-sm flex items-center gap-1.5">
              <span
                className="whitespace-nowrap overflow-hidden block min-w-0 flex-1"
                style={{
                  maskImage: 'linear-gradient(to right, #000 80%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to right, #000 80%, transparent 100%)',
                }}
              >
                {cleanSongTitle(currentSong.title)}
              </span>
              {isPlaying && (
                <div className="flex items-end gap-0.5 h-3.5 flex-shrink-0">
                  <span className="w-0.5 h-2 bg-primary animate-pulse rounded-full" />
                  <span className="w-0.5 h-3.5 bg-primary animate-pulse delay-75 rounded-full" />
                  <span className="w-0.5 h-2.5 bg-primary animate-pulse delay-150 rounded-full" />
                </div>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); toggleLike(currentSong.id); }}
                title={liked ? t('player_unlike') : t('player_like')}
                aria-label={liked ? 'Unlike' : 'Like'}
                className={cn('p-1 rounded-full transition-colors flex-shrink-0', liked ? 'text-primary' : 'text-secondary hover:text-primary')}
              >
                <Heart className={cn('w-3.5 h-3.5', liked ? 'fill-current' : '')} />
              </button>
            </div>
            <div
              className="text-xs whitespace-nowrap overflow-hidden mt-0.5 text-[rgba(255,255,255,0.68)]"
              style={{
                maskImage: 'linear-gradient(to right, #000 78%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to right, #000 78%, transparent 100%)',
              }}
            >
              {formatArtist(currentSong.artist)}
            </div>
          </div>
        </div>
        </div>

        {/* Center: playback controls */}
        <div className="flex items-center justify-center gap-1.5 flex-shrink-0">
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
          <span onClick={(e) => e.stopPropagation()} className="flex items-center justify-center px-1.5">
            <WavyPlayButton
              playing={isPlaying}
              loading={isLoadingAudio}
              onToggle={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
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

        {/* Right: controls & volume slider */}
        <div className="flex items-center justify-end gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={(e) => { e.stopPropagation(); setShowMiniLyrics(true); }}
            title={t('player_view_lyrics')}
            aria-label={t('player_view_lyrics')}
            className="p-1.5 rounded-full text-secondary hover:text-primary hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center"
          >
            <Music className="w-4 h-4 text-primary" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              const st = usePlayerStore.getState();
              if (st.casting) st.stopCasting();
              else st.startCasting();
            }}
            title={casting ? t('player_cast_stop') : t('player_cast')}
            aria-label="Cast"
            className={cn('p-1.5 rounded-full transition-all active:scale-95 flex items-center justify-center', casting ? 'text-primary bg-white/10' : 'text-secondary hover:text-primary hover:bg-white/10')}
          >
            <Cast className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); setVolume(volume > 0 ? 0 : 0.8); }}
            title="Volume"
            aria-label="Toggle mute"
            className="flex p-1.5 rounded-full text-secondary hover:text-primary hover:bg-white/10 active:scale-95 transition-all items-center justify-center"
          >
            {volume > 0 ? <Volume2 className="w-4 h-4 text-secondary hover:text-primary" /> : <VolumeX className="w-4 h-4 text-primary" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="block flex-shrink-0 w-16 md:w-24 h-1.5 accent-primary cursor-pointer rounded-lg bg-white/25 ml-1.5"
            aria-label="Volume"
          />
        </div>
      </div>

      {showMiniLyrics && (
        <LyricsModal
          artist={currentSong.artist}
          track={currentSong.title}
          onClose={() => setShowMiniLyrics(false)}
        />
      )}
    </div>
  );
};

export type MandalaVariant = "lotus" | "starburst" | "petals";

export interface TrackVisualTheme {
  variant: MandalaVariant;
  primaryRgb: string;
  secondaryRgb: string;
  strokeColor: string;
  hueRangeDeg: number;
}

export const MOOD_THEMES: Record<string, TrackVisualTheme> = {
  kalyana_virundhu: {
    variant: "lotus",
    primaryRgb: "161, 136, 19",
    secondaryRgb: "120, 83, 15",
    strokeColor: "rgba(251, 191, 36, 0.7)",
    hueRangeDeg: 14,
  },
  vaa_kannamma: {
    variant: "petals",
    primaryRgb: "161, 136, 19",
    secondaryRgb: "120, 83, 15",
    strokeColor: "rgba(251, 191, 36, 0.55)",
    hueRangeDeg: 14,
  },
  retro: {
    variant: "lotus",
    primaryRgb: "202, 138, 4",
    secondaryRgb: "120, 53, 15",
    strokeColor: "rgba(251, 191, 36, 0.52)",
    hueRangeDeg: 10,
  },
  mass: {
    variant: "starburst",
    primaryRgb: "220, 38, 38",
    secondaryRgb: "185, 28, 28",
    strokeColor: "rgba(248, 113, 113, 0.55)",
    hueRangeDeg: 16,
  },
  romance: {
    variant: "petals",
    primaryRgb: "225, 29, 72",
    secondaryRgb: "147, 51, 234",
    strokeColor: "rgba(251, 113, 133, 0.5)",
    hueRangeDeg: 14,
  },
  devotional: {
    variant: "lotus",
    primaryRgb: "245, 158, 11",
    secondaryRgb: "217, 119, 6",
    strokeColor: "rgba(251, 191, 36, 0.55)",
    hueRangeDeg: 8,
  },
  chill: {
    variant: "petals",
    primaryRgb: "56, 189, 248",
    secondaryRgb: "129, 140, 248",
    strokeColor: "rgba(125, 211, 252, 0.5)",
    hueRangeDeg: 12,
  },
  default: {
    variant: "lotus",
    primaryRgb: "202, 138, 4",
    secondaryRgb: "120, 53, 15",
    strokeColor: "rgba(251, 191, 36, 0.52)",
    hueRangeDeg: 10,
  },
};

export function getTrackTheme(song?: any): TrackVisualTheme {
  if (!song) return MOOD_THEMES.default;
  const text = `${song.title || ''} ${song.album || ''} ${song.artist || ''} ${song.era || ''}`.toLowerCase();
  if (/kalyana virundhu|yugendran|anthony daasan|priya jerson|festive|upbeat|celebration/i.test(text)) return MOOD_THEMES.kalyana_virundhu;
  if (/vaa kannamma|hesham|uthara|vignesh|once more/i.test(text)) return MOOD_THEMES.vaa_kannamma;
  if (/mass|action|beat|kuthu|fast|rage|rowdy|temple/i.test(text)) return MOOD_THEMES.mass;
  if (/romance|melody|love|kadhal|duet|soft|sweet/i.test(text)) return MOOD_THEMES.romance;
  if (/devotional|bhakti|god|lord|amman|lord|folk/i.test(text)) return MOOD_THEMES.devotional;
  if (/chill|lofi|ambient|sleep|relax|peace/i.test(text)) return MOOD_THEMES.chill;
  if (/retro|classic|90s|80s|old|ilaiyaraaja|spb|chinna thambi|arachcha/i.test(text)) return MOOD_THEMES.retro;
  return MOOD_THEMES.default;
}

export type MandalaMotif = "lotus" | "starburst" | "petals" | "arrows";

export interface TrackMotionTheme {
  motif: MandalaMotif;
  strokeHex: string;     // Replaces flat white
  glowRgb: string;       // Drop-shadow / beat aura
  bgPrimaryRgb: string;  // Main radial glow
  bgSecondaryRgb: string;// Secondary radial glow
  baseSpeedDegPerSec: number;
  maxHueShiftDeg: number;
}

export function getTrackMotionTheme(song: {
  title?: string;
  mood?: string | string[];
  genre?: string;
  album?: string;
  artist?: string;
}): TrackMotionTheme {
  const m = Array.isArray(song?.mood) ? song.mood.join(" ") : (song?.mood || "");
  const text = `${song?.title || ""} ${m} ${song?.genre || ""} ${song?.album || ""} ${song?.artist || ""}`.toLowerCase();

  if (text.includes("mass") || text.includes("dance") || text.includes("energy") || text.includes("action") || text.includes("kuthu") || text.includes("workout")) {
    return {
      motif: "starburst",
      strokeHex: "#fb923c",
      glowRgb: "249, 115, 22",
      bgPrimaryRgb: "220, 38, 38",
      bgSecondaryRgb: "180, 83, 9",
      baseSpeedDegPerSec: 22,
      maxHueShiftDeg: 18,
    };
  }

  if (text.includes("kan irandil") || text.includes("irandil")) {
    return {
      motif: "petals",
      strokeHex: "#f472b6",
      glowRgb: "219, 39, 119",
      bgPrimaryRgb: "219, 39, 119",
      bgSecondaryRgb: "120, 53, 15",
      baseSpeedDegPerSec: 14,
      maxHueShiftDeg: 14,
    };
  }

  if (text.includes("kanaa") || text.includes("kaangiren") || text.includes("chitra") || text.includes("balasubrahmanyam")) {
    return {
      motif: "petals",
      strokeHex: "#fb7185",
      glowRgb: "244, 63, 94",
      bgPrimaryRgb: "217, 119, 6",
      bgSecondaryRgb: "120, 53, 15",
      baseSpeedDegPerSec: 14,
      maxHueShiftDeg: 14,
    };
  }

  if (text.includes("romance") || text.includes("melody") || text.includes("love") || text.includes("kadhal") || text.includes("chudithar") || text.includes("poovellam") || text.includes("vaa kannamma")) {
    return {
      motif: "petals",
      strokeHex: "#fb7185",
      glowRgb: "244, 63, 94",
      bgPrimaryRgb: "190, 24, 93",
      bgSecondaryRgb: "124, 58, 237",
      baseSpeedDegPerSec: 14,
      maxHueShiftDeg: 15,
    };
  }

  if (text.includes("megam") || text.includes("karukkuthu") || text.includes("ilaiyaraaja") || text.includes("retro") || text.includes("classic")) {
    return {
      motif: "arrows",
      strokeHex: "#f59e0b",
      glowRgb: "217, 119, 6",
      bgPrimaryRgb: "217, 119, 6",
      bgSecondaryRgb: "120, 53, 15",
      baseSpeedDegPerSec: 16,
      maxHueShiftDeg: 12,
    };
  }

  // Warm romantic gold-amber default for tracks like Chudithar Aninthu, Thirumana Malargal, Kalyana Virundhu
  return {
    motif: "lotus",
    strokeHex: "#fbbf24",
    glowRgb: "245, 158, 11",
    bgPrimaryRgb: "217, 119, 6",
    bgSecondaryRgb: "146, 64, 14",
    baseSpeedDegPerSec: 16,
    maxHueShiftDeg: 14,
  };
}

export const getTrackArtTheme = getTrackMotionTheme;

export function useBeatMandalaEngine(
  isPlaying: boolean,
  bpm = 104,
  baseDegPerSec = 18,
  maxHueShiftDeg = 14
) {
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    if (!isPlaying) {
      el.style.setProperty("--beat", "0");
      return;
    }

    let rafId = 0;
    let lastNow = performance.now();
    const startNow = lastNow;
    let angleDeg = 0;
    const beatPeriodMs = (60 / bpm) * 1000;

    const step = (now: number) => {
      const dtSec = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      const phase = ((now - startNow) % beatPeriodMs) / beatPeriodMs;
      const beat = Math.pow(1 - phase, 2.2);

      angleDeg = (angleDeg + dtSec * (baseDegPerSec + beat * 28)) % 360;
      const hueShift = (beat - 0.5) * 2 * maxHueShiftDeg;

      el.style.setProperty("--beat", beat.toFixed(3));
      el.style.setProperty("--spin-deg", `${angleDeg.toFixed(1)}deg`);
      el.style.setProperty("--hue-shift", `${hueShift.toFixed(1)}deg`);

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, bpm, baseDegPerSec, maxHueShiftDeg]);

  return stageRef;
}

export const ClearMandalaArt = SongMandalaSvg;

export function SongMandalaSvg({ variant, strokeHex }: { variant: MandalaMotif; strokeHex?: string }) {
  return (
    <svg
      viewBox="0 0 400 400"
      className="yazh-mandala-spinner kanaa-final-mandala kan-irandil-mandala"
      fill="none"
      aria-hidden="true"
      style={strokeHex ? { color: strokeHex } : undefined}
    >
      <circle cx="200" cy="200" r="166" stroke="currentColor" strokeWidth="2" />
      <circle
        cx="200"
        cy="200"
        r="146"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeDasharray="7 6"
      />

      {Array.from({ length: 12 }).map((_, i) => (
        <g key={i} transform={`rotate(${i * 30} 200 200)`}>
          {variant === "lotus" && (
            <>
              <path
                d="M200 34 C218 64, 218 92, 200 116 C182 96, 182 64, 200 34 Z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="200" cy="22" r="4.5" fill="currentColor" />
            </>
          )}
          {variant === "starburst" && (
            <>
              <line x1="200" y1="22" x2="200" y2="112" stroke="currentColor" strokeWidth="2.4" />
              <polygon points="200,14 206,26 200,38 194,26" fill="currentColor" />
            </>
          )}
          {variant === "petals" && (
            <>
              <ellipse cx="200" cy="58" rx="13" ry="26" stroke="currentColor" strokeWidth="2" />
              <circle cx="200" cy="22" r="4" fill="currentColor" />
            </>
          )}
          {variant === "arrows" && (
            <>
              <line x1="200" y1="20" x2="200" y2="110" stroke="currentColor" strokeWidth="2" />
              <polygon points="200,12 208,28 192,28" fill="currentColor" />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}

export function useLiveMandalaMotion(
  stageRef: React.RefObject<HTMLElement | null>,
  isPlaying: boolean,
  baseSpeedDegPerSec = 16,
  maxHueShiftDeg = 14,
  bpm = 108
) {
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !isPlaying) return;

    let rafId = 0;
    let lastTime = performance.now();
    let angle = 0;
    const startTime = lastTime;
    const beatMs = (60 / bpm) * 1000;

    const frame = (now: number) => {
      const dtSec = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const phase = ((now - startTime) % beatMs) / beatMs;
      const beat = Math.pow(1 - phase, 2.2);

      angle = (angle + dtSec * (baseSpeedDegPerSec + beat * 24)) % 360;
      const hueDeg = (beat - 0.5) * 2 * maxHueShiftDeg;

      el.style.setProperty("--beat", beat.toFixed(3));
      el.style.setProperty("--spin-deg", `${angle.toFixed(1)}deg`);
      el.style.setProperty("--hue-shift", `${hueDeg.toFixed(1)}deg`);

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [stageRef, isPlaying, baseSpeedDegPerSec, maxHueShiftDeg, bpm]);
}

function SongCoverMandala({
  visible,
  song,
  isPlaying,
  beatReactive,
  stageRef,
}: {
  visible: boolean;
  song: any;
  isPlaying: boolean;
  beatReactive: boolean;
  stageRef: React.RefObject<HTMLElement | null>;
}) {
  const theme = useMemo(() => getTrackMotionTheme(song), [song]);
  useLiveMandalaMotion(stageRef, isPlaying && beatReactive, theme.baseSpeedDegPerSec, theme.maxHueShiftDeg, 108);

  if (!visible) return null;

  return (
    <div
      className="absolute pointer-events-none flex items-center justify-center transition-all duration-500"
      style={
        {
          '--mandala-stroke': theme.strokeHex,
          '--mandala-glow': theme.glowRgb,
          width: '138%',
          aspectRatio: '1 / 1',
          zIndex: 1,
          mixBlendMode: 'screen',
        } as any
      }
    >
      <SongMandalaSvg variant={theme.motif} strokeHex={theme.strokeHex} />
    </div>
  );
}

export function useBeatVisuals(isPlaying: boolean, bpm = 112) {
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const beatPeriodMs = (60 / bpm) * 1000;

    const tick = (now: number) => {
      const phase = ((now - start) % beatPeriodMs) / beatPeriodMs;
      const beat = isPlaying ? Math.pow(1 - phase, 2.2) : 0;
      const root = document.documentElement;
      root.style.setProperty("--beat", beat.toFixed(3));
      root.style.setProperty("--hue-shift", `${((beat - 0.5) * 16).toFixed(1)}deg`);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, bpm]);
}

export const FullPlayer = ({ onClose }: { onClose: () => void }) => {
  const { currentSong, isPlaying, isLoadingAudio, togglePlay, nextSong, prevSong, progress, currentTime, duration, setProgress, volume, setVolume, shuffle, repeat, toggleShuffle, toggleRepeat, queue, playSong, sleepEndsAt, setSleepTimer } = usePlayerStore();
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const isLiked = useLibraryStore((s) => s.isLiked);
  const playlists = useLibraryStore((s) => s.playlists);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const addToPlaylist = useLibraryStore((s) => s.addToPlaylist);
  const offlineTracks = useLibraryStore((s) => s.offlineTracks);
  const [playerMode, setPlayerMode] = useState<"docked" | "fullscreen">("fullscreen");
  const [showLyricsModal, setShowLyricsModal] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [newPlName, setNewPlName] = useState('');
  const t = useT();
  const [shareState, setShareState] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState<number>(0);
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

  const formattedArtist = formatCompactArtist(currentSong.artist);
  const albumDisplay = (currentSong.album && currentSong.album !== 'YouTube Music') ? currentSong.album : '';
  const metadataSubtext = [formattedArtist, albumDisplay].filter(Boolean).join(' • ');
  const showMandala = useSettingsStore((s) => s.showMandala);
  const mandalaIntensity = useSettingsStore((s: any) => s.mandalaIntensity ?? 1.0);
  const mandalaSpeed = useSettingsStore((s: any) => s.mandalaSpeed ?? 1.0);
  const beatReactiveColors = useSettingsStore((s) => s.beatReactiveColors);
  const theme = useMemo(() => resolveSongVisualTheme(currentSong), [currentSong]);
  const stageRef = useBeatMandalaEngine(isPlaying && beatReactiveColors, 110, theme.baseSpeedDeg, theme.maxHueShiftDeg);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty("--mandala-color", theme.mandalaColor);
    el.style.setProperty("--glow-1", theme.glowPrimaryRgb);
    el.style.setProperty("--glow-2", theme.glowSecondaryRgb);
  }, [theme, stageRef]);

  return (
    <motion.div 
      ref={stageRef}
      initial={{ opacity: 0, y: '100%' }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      role="dialog"
      aria-modal="true"
      aria-label={t('player_now_playing')}
      className={`bg-base flex flex-col now-playing-view yazh-now-playing-stage ${
        playerMode === "fullscreen" ? "yazh-player-panel--fullscreen" : "yazh-player-panel--docked"
      }`}
      style={
        {
          '--beat': 'var(--beat, 0)',
          '--spin-deg': 'var(--spin-deg, 0deg)',
          '--hue-shift': 'var(--hue-shift, 0deg)',
          '--glow-1': theme.glowPrimaryRgb,
          '--glow-2': theme.glowSecondaryRgb,
          '--mandala-color': theme.mandalaColor,
        } as any
      }
    >
      {/* Dynamic Background Glow & Beat-Reactive Palette */}
      <div
        className="absolute inset-0 bg-cover bg-center blur-3xl opacity-45 pointer-events-none scale-125 transition-all duration-700 ease-out"
        style={{ backgroundImage: `url(${coverFor(currentSong)})` }}
      />
      {/* Readability Vignette Overlay */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#08090C] via-transparent to-[#08090C]/85" />

      {/* Header Bar — drag down anywhere here to minimize */}
      <motion.div
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0.18}
        dragMomentum={false}
        onDragEnd={(_e, info) => {
          if (info.offset.y > 110 || info.velocity.y > 800) onClose();
        }}
        className="relative z-25 now-playing-header-bar px-6 md:px-14 pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 touch-none select-none flex items-center justify-between w-full"
      >
        <div className="flex items-center gap-2 header-left-btn z-10">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-zinc-100 hover:text-white transition-colors bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md shadow-lg border border-white/15 flex items-center gap-2 text-sm font-medium active:scale-95"
          >
            <ChevronDown className="w-5 h-5" />
            <span>{t('player_minimize')}</span>
          </button>
          <button
            onClick={() => setPlayerMode(m => m === "fullscreen" ? "docked" : "fullscreen")}
            className="px-3 py-2.5 text-zinc-100 hover:text-white transition-colors bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md shadow-lg border border-white/15 text-xs font-medium active:scale-95"
            title={playerMode === "fullscreen" ? "Dock Panel" : "Fullscreen"}
          >
            <span>{playerMode === "fullscreen" ? "🗗" : "🗖"}</span>
          </button>
        </div>

        <div className="absolute left-1/2 -translate-x-1/2 text-center pointer-events-none">
          <div className="text-xs font-bold text-zinc-400 tracking-[0.25em] uppercase">{t('player_now_playing')}</div>
        </div>

        <div className="flex items-center gap-4 z-10 header-right-btn pr-6 md:pr-12">
          <div className="relative">
            <button
              onClick={() => setShowSleepMenu((v) => !v)}
              title={sleepEndsAt ? t('player_sleep_in', { m: sleepLeftMin }) : t('player_sleep_timer')}
              aria-expanded={showSleepMenu}
              className={cn('p-3 rounded-full backdrop-blur-md transition-colors relative', sleepEndsAt ? 'text-primary bg-primary/20' : 'text-white/70 hover:text-primary bg-white/5 hover:bg-white/10')}
            >
              <Timer className="w-5 h-5" />
              {sleepEndsAt !== null && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-primary text-black text-[10px] font-bold flex items-center justify-center">
                  {sleepLeftMin}m
                </span>
              )}
            </button>
            {showSleepMenu && (
              <div className="absolute top-14 right-0 w-44 rounded-2xl bg-[#1a1a1e] border border-white/10 shadow-2xl p-2 z-30">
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
          <button
            onClick={() => setShowQueue(true)}
            title={t('player_queue')}
            aria-label={t('player_open_queue')}
            className="p-3 text-white/70 hover:text-primary transition-colors bg-white/5 rounded-full backdrop-blur-md hover:bg-white/10 active:scale-95 relative"
          >
            <ListMusic className="w-5 h-5" />
             {queue.length > 0 && (
               <span className="absolute min-w-5 h-5 px-1.5 rounded-full bg-primary text-black text-[11px] font-extrabold flex items-center justify-center border border-black/70 shadow-[0_2px_10px_rgba(0,0,0,0.9)] yazh-queue-badge" style={{ top: '-3px', right: '-3px' }}>
                 {queue.length}
               </span>
             )}
          </button>
        </div>
      </motion.div>

      {/* Centered Single Container */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-6 max-w-2xl mx-auto w-full space-y-3.5 my-auto">
        {/* Album Artwork with Rotating Mandala Frame & Slow-Breathing Ambient Glow */}
         <motion.div
           layoutId="album-art"
           className="yazh-cover-stage relative group flex-shrink-0 flex items-center justify-center -translate-y-6 mb-4"
           style={
             {
               "--spin-dur": "24s",
               "--spin-state": isPlaying ? "running" : "paused",
               overflow: 'visible',
             } as React.CSSProperties
           }
         >
           <div
             className="cinematic-blur absolute w-80 h-80 md:w-96 md:h-96 rounded-full pointer-events-none animate-pulse"
             style={{
               background: 'radial-gradient(circle, rgba(245, 158, 11, 0.4) 0%, rgba(194, 65, 12, 0.2) 50%, rgba(0, 0, 0, 0) 75%)',
               filter: 'blur(70px)',
               zIndex: 0,
               animationDuration: '6s',
             }}
           />
           {showMandala && (
             <DynamicMoodMandala
               track={currentSong}
               isPlaying={isPlaying}
               visible={true}
             />
           )}
           <ArtworkImage
             src={coverFor(currentSong)}
             alt={currentSong.title}
             className="yazh-cover-img"
             iconSize="w-16 h-16"
           />
         </motion.div>

        {/* Title & Clickable Artist Credits */}
        <div className="text-center space-y-2 w-full">
          <div className="flex items-center justify-center gap-3 px-4 pt-2">
            <h1 className="text-2xl md:text-3xl font-extrabold text-primary tracking-tight line-clamp-2 leading-tight break-words" title={currentSong.title}>
              {currentSong.title}
            </h1>
          </div>
          <div className="now-playing-artists text-sm md:text-base font-medium flex flex-wrap items-center justify-center gap-1.5 px-4">
            {currentSong.artist.split(/,|\+/).map((a, i, arr) => {
              const name = a.trim();
              if (!name) return null;
              return (
                <React.Fragment key={i}>
                  <button
                    onClick={() => useNavStore.getState().openArtist(name)}
                    className="hover:text-primary hover:underline transition-colors text-left font-medium cursor-pointer"
                  >
                    {name}
                  </button>
                  {i < arr.length - 1 && <span className="opacity-60">•</span>}
                </React.Fragment>
              );
            })}
          </div>
          {currentSong.album && currentSong.album !== 'Single' && currentSong.album !== 'YouTube Music' && (
            <p className="text-xs text-secondary">{currentSong.album}</p>
          )}
          {(() => {
            const q = currentSong.audioQuality || '';
            if (!q) return null;
            const lossless = /flac|lossless|hi-?res/i.test(q);
            const hiFi = !lossless && /\d{3,}kbps|ultra|high quality|hq/i.test(q);
            const label = lossless ? 'FLAC · Lossless' : hiFi ? q : q;
            return (
              <span className="inline-block px-3.5 py-1.5 rounded-full border border-white/15 bg-white/5 text-zinc-300 text-[10px] font-medium tracking-wider uppercase backdrop-blur-md mt-3.5 shadow-sm">
                {label}
              </span>
            );
          })()}
        </div>

        {/* Consolidated Utility Action Row */}
        <div className="flex items-center justify-center gap-3 px-4 flex-wrap">
          <button
            onClick={() => toggleLike(currentSong.id)}
            aria-pressed={liked}
            className={`action-btn h-11 w-11 rounded-full border border-white/15 backdrop-blur-md flex items-center justify-center flex-shrink-0 shadow-md ${
              liked ? 'bg-primary text-black border-primary' : 'bg-white/10 text-zinc-100 hover:bg-white/20'
            }`}
            title={liked ? t('player_unlike') : t('player_like')}
          >
            <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
          </button>

          <button
            onClick={() => setShowPlaylistPicker((v) => !v)}
            className="action-btn h-11 w-11 bg-white/10 text-zinc-100 border border-white/15 rounded-full backdrop-blur-md flex items-center justify-center shadow-md hover:bg-white/20 relative"
            title={t('player_add_playlist')}
            aria-expanded={showPlaylistPicker}
          >
            <Plus className="w-5 h-5" />
          </button>

          <button
            onClick={handleOfflineToggle}
            disabled={offlineBusy}
            title={offlineSaved ? t('player_offline_saved') : t('player_offline_save')}
            className={`action-btn h-11 w-11 rounded-full border border-white/15 backdrop-blur-md flex items-center justify-center shadow-md hover:bg-white/25 disabled:opacity-60 ${
              offlineSaved ? 'border-primary/40 bg-primary/20 text-primary' : 'bg-white/10 text-zinc-100'
            }`}
          >
            {offlineBusy ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : offlineSaved ? (
              <Check className="w-5 h-5 text-primary" />
            ) : (
              <Download className="w-5 h-5" />
            )}
          </button>

          <button
            onClick={handleCastToggle}
            title={casting ? 'Stop Casting / Picture-in-Picture' : 'Cast / Picture-in-Picture (Switch to Video Mode)'}
            className={`action-btn h-11 w-11 rounded-full border border-white/15 backdrop-blur-md flex items-center justify-center shadow-md ${
              casting ? 'border-primary/40 bg-primary/20 text-primary' : 'bg-white/10 text-zinc-100 hover:bg-white/20'
            }`}
          >
            <Cast className="w-5 h-5" />
          </button>

          <button
            onClick={shareSong}
            className="action-btn h-11 w-11 bg-white/10 text-zinc-100 border border-white/15 rounded-full backdrop-blur-md flex items-center justify-center shadow-md hover:bg-white/20 flex-shrink-0"
            title={shareState === 'copied' ? t('player_copied') : t('player_share')}
          >
            {shareState === 'idle' ? <Share2 className="w-5 h-5" /> : <Check className="w-5 h-5 text-primary" />}
          </button>
        </div>

        {showPlaylistPicker && (
          <div className="w-full max-w-xs rounded-2xl bg-[#1a1a1e] border border-white/10 shadow-2xl p-3 z-30 mx-auto">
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

        {/* Prominent Lyrics Pill Button */}
        <div className="my-3">
          <button
            onClick={() => setShowLyricsModal(true)}
            className="action-btn lyrics-btn flex-shrink-0 px-6 py-3 bg-white/10 text-zinc-100 border border-white/15 rounded-full gap-2 font-medium text-sm backdrop-blur-md shadow-xl hover:bg-white/20 transition-all flex items-center justify-center cursor-pointer"
            title="View Lyrics (L)"
          >
            <Music className="w-4 h-4 text-primary flex-shrink-0" />
            <span>{t('player_view_lyrics')}</span>
          </button>
        </div>

        {/* Timeline Progress Bar with Hover Preview Tooltip */}
        <div className="w-full max-w-md mx-auto space-y-2 px-4">
          <div
            onPointerDown={handleScrubStart}
            onPointerMove={(e) => {
              if (scrubbing.current) seekFromClientX(e.currentTarget, e.clientX);
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
              setHoverPct(pct);
              if (duration > 0) setHoverTime((pct / 100) * duration);
            }}
            onPointerLeave={() => setHoverTime(null)}
            onPointerUp={endScrub}
            onPointerCancel={endScrub}
            role="slider"
            aria-label="Seek position"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
            className="w-full py-4 -my-4 cursor-pointer touch-none select-none group relative"
          >
            {hoverTime !== null && (
              <div
                className="absolute -top-10 -translate-x-1/2 px-2.5 py-1 bg-black/95 border border-white/20 rounded-lg text-xs font-mono text-white shadow-2xl pointer-events-none whitespace-nowrap z-30 backdrop-blur-md"
                style={{ left: `${hoverPct}%` }}
              >
                {formatTime(hoverTime)}
              </div>
            )}
            <div className="w-full h-2.5 bg-[rgba(255,255,255,0.2)] rounded-full relative group shadow-inner border border-white/10 overflow-hidden">
              <div
                className="absolute left-0 top-0 h-full bg-primary shadow-[0_0_12px_var(--accent,#1db954)] transition-[width] duration-150"
                style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-[0_0_10px_rgba(255,255,255,0.9)] group-hover:scale-125 transition-transform pointer-events-none -translate-x-1/2"
                style={{ left: `${duration ? (currentTime / duration) * 100 : 0}%` }}
              />
            </div>
          </div>
          <div className="flex justify-between items-center text-xs text-white/70 font-semibold px-0.5 pt-2 tabular-nums">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Playback Controls & Centered Volume Control */}
        <div className="w-full space-y-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-center gap-6 md:gap-10">
            <button
              onClick={toggleShuffle}
              aria-pressed={shuffle}
              aria-label={shuffle ? 'Shuffle on' : 'Shuffle off'}
              title="Shuffle (S)"
              className={`p-3 rounded-xl hover:scale-110 transition-all duration-200 ${
                shuffle ? 'bg-primary/20 text-primary shadow-[0_0_10px_rgba(255,255,255,0.15)]' : 'text-white/75 hover:text-primary bg-white/5'
              }`}
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button onClick={prevSong} title="Previous Track" aria-label="Previous Track" className="text-white/95 hover:text-primary hover:scale-110 transition-transform duration-200 p-2">
              <SkipBack className="w-8 h-8 md:w-9 md:h-9 fill-current" />
            </button>

            <WavyPlayButton
              playing={isPlaying}
              loading={isLoadingAudio}
              onToggle={togglePlay}
              sizeClass="w-16 h-16 md:w-20 md:h-20"
              iconClass="w-8 h-8"
            />

            <button onClick={nextSong} title="Next Track" aria-label="Next Track" className="text-white/95 hover:text-primary hover:scale-110 transition-transform duration-200 p-2">
              <SkipForward className="w-8 h-8 md:w-9 md:h-9 fill-current" />
            </button>

            <button
              onClick={toggleRepeat}
              aria-label={repeat === 'off' ? 'Repeat off' : repeat === 'all' ? 'Repeat all' : 'Repeat one'}
              aria-pressed={repeat !== 'off'}
              title="Repeat (R)"
              className={`p-3 rounded-xl hover:scale-110 transition-all duration-200 ${
                repeat !== 'off' ? 'bg-primary/20 text-primary shadow-[0_0_10px_rgba(255,255,255,0.15)]' : 'text-white/75 hover:text-primary bg-white/5'
              }`}
            >
              <Repeat className="w-5 h-5" />
            </button>
          </div>

          <div className="relative flex items-center justify-center gap-3 w-full max-w-xs mx-auto pt-1 px-4 py-2 bg-white/5 border border-white/10 rounded-full backdrop-blur-md group" style={{ margin: '10px auto 0' }}>
            <span title="Mute / Unmute (M)" className="cursor-pointer flex items-center">
              <Volume2
                className="w-4 h-4 text-zinc-300 flex-shrink-0 hover:text-primary transition-colors"
                onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
              />
            </span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              aria-label={t('player_volume')}
              style={{ '--volume-percent': `${volume * 100}%` } as any}
              className="miniplayer-volume-slider cursor-pointer block flex-1 w-full h-1.5 accent-primary rounded-lg bg-white/20"
            />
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
