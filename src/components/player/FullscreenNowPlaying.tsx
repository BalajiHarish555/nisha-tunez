import React, { useEffect, useRef, useState, useMemo } from "react";
import { NowPlayingArtwork } from "./NowPlayingArtwork";
import { useShowMandala } from "./mandalaStore";
import { resolveSongVisualTheme } from "./songVisualTheme";
import { usePlayerStore } from "../../hooks/usePlayerStore";

export interface TrackItem {
  id: string;
  title: string;
  artists: string;
  album?: string;
  coverUrl: string;
  durationSec: number;
  bpm?: number;
  glowPrimaryRgb?: string;
  glowSecondaryRgb?: string;
}

interface FullscreenNowPlayingProps {
  track?: TrackItem;
  isOpen: boolean;
  onMinimize: () => void;
  onOpenLyrics: () => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const FullscreenNowPlaying: React.FC<FullscreenNowPlayingProps> = ({
  track: propTrack,
  isOpen,
  onMinimize,
  onOpenLyrics,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isLiked, setIsLiked] = useState(false);

  const { currentSong, isPlaying, togglePlay, currentTime, duration, setProgress, volume, setVolume } = usePlayerStore();
  const { showMandala, setShowMandala } = useShowMandala();

  const activeSong = propTrack || (currentSong ? {
    id: currentSong.id,
    title: currentSong.title,
    artists: currentSong.artist,
    album: currentSong.album,
    coverUrl: currentSong.albumArt,
    durationSec: duration || currentSong.duration || 180,
    bpm: 108,
  } : null);

  const theme = useMemo(() => resolveSongVisualTheme(activeSong || { title: 'Now Playing' }), [activeSong]);

  // Sync per-song glow palette
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty("--glow-1", theme.glowPrimaryRgb);
    el.style.setProperty("--glow-2", theme.glowSecondaryRgb);
    el.style.setProperty("--mandala-color", theme.mandalaColor);
  }, [theme]);

  // Beat-reactive ambient lighting loop (--beat 0..1)
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !isOpen) return;

    if (!isPlaying) {
      el.style.setProperty("--beat", "0");
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const beatMs = (60 / 108) * 1000;

    const tick = (now: number) => {
      const phase = ((now - start) % beatMs) / beatMs;
      const beat = Math.pow(1 - phase, 2.2);
      el.style.setProperty("--beat", beat.toFixed(3));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, isPlaying]);

  if (!isOpen || !activeSong) return null;

  const durationSec = duration || activeSong.durationSec || 180;
  const currentTimeSec = currentTime || 0;
  const progressPct = durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / durationSec) * 100)) : 0;

  return (
    <section
      ref={stageRef}
      className="yazh-fullscreen-player yazh-now-playing-stage"
      aria-label="Now Playing"
    >
      <header className="yazh-fp-header">
        <button type="button" className="yazh-fp-minimize" onClick={onMinimize}>
          Minimize
        </button>
        <span className="yazh-fp-eyebrow">NOW PLAYING</span>
        <button
          type="button"
          className="yazh-fp-chip"
          onClick={() => setShowMandala(!showMandala)}
          aria-pressed={showMandala}
        >
          Mandala: {showMandala ? "On" : "Off"}
        </button>
      </header>

      <main className="yazh-fp-body">
        <div style={{ fontSize: 12, color: "#f59e0b", marginBottom: 4 }}>
          Mandala debug: {String(showMandala)}
        </div>
        <NowPlayingArtwork
          coverUrl={activeSong.coverUrl}
          title={activeSong.title}
        />

        <h1 className="yazh-fp-title">{activeSong.title}</h1>
        <p className="yazh-fp-artists">{activeSong.artists}</p>

        <div className="yazh-fp-meta-row">
          <span className="yazh-fp-badge">HIGH QUALITY AAC (320KBPS)</span>
          <button type="button" className="yazh-fp-lyrics-btn" onClick={onOpenLyrics}>
            View Lyrics
          </button>
        </div>

        <div className="yazh-fp-actions">
          <button
            type="button"
            aria-label="Like track"
            aria-pressed={isLiked}
            onClick={() => setIsLiked((prev) => !prev)}
            className="action-btn h-11 w-11 rounded-full border border-white/15 bg-white/10 flex items-center justify-center text-white shadow-md"
          >
            {isLiked ? "♥" : "♡"}
          </button>
          <button type="button" aria-label="Add to playlist" className="action-btn h-11 w-11 rounded-full border border-white/15 bg-white/10 flex items-center justify-center text-white shadow-md">+</button>
          <button type="button" aria-label="Download track" className="action-btn h-11 w-11 rounded-full border border-white/15 bg-white/10 flex items-center justify-center text-white shadow-md">↓</button>
          <button type="button" aria-label="Cast or output" className="action-btn h-11 w-11 rounded-full border border-white/15 bg-white/10 flex items-center justify-center text-white shadow-md">⧉</button>
          <button type="button" aria-label="Share track" className="action-btn h-11 w-11 rounded-full border border-white/15 bg-white/10 flex items-center justify-center text-white shadow-md">⇪</button>
        </div>

        <div className="yazh-fp-scrubber-wrap w-full max-w-md mx-auto px-4">
          <input
            type="range"
            min={0}
            max={durationSec}
            value={currentTimeSec}
            onChange={(e) => {
              const sec = Number(e.target.value);
              const pct = (sec / durationSec) * 100;
              setProgress(pct);
            }}
            style={{ "--pct": `${progressPct}%` } as React.CSSProperties}
            className="yazh-fp-scrubber w-full h-2 accent-primary cursor-pointer rounded-lg bg-white/10"
            aria-label="Seek track position"
          />
          <div className="yazh-fp-times flex justify-between items-center text-xs text-white/70 font-semibold px-0.5 pt-2 tabular-nums">
            <span>{formatClock(currentTimeSec)}</span>
            <span>{formatClock(durationSec)}</span>
          </div>
        </div>

        <div className="yazh-fp-transport flex items-center justify-center gap-6 md:gap-10 pt-1">
          <button type="button" aria-label="Shuffle" className="p-3 text-white/75 hover:text-primary">⇄</button>
          <button type="button" aria-label="Previous track" className="p-2 text-white/75 hover:text-primary">⏮</button>
          <button
            type="button"
            aria-label={isPlaying ? "Pause" : "Play"}
            aria-pressed={isPlaying}
            onClick={togglePlay}
            className="yazh-fp-main-play w-16 h-16 md:w-20 md:h-20 rounded-full bg-white text-black font-extrabold flex items-center justify-center shadow-[0_0_25px_rgba(255,255,255,0.4)] hover:scale-105 active:scale-95 transition-all"
          >
            {isPlaying ? "❚❚" : "▶"}
          </button>
          <button type="button" aria-label="Next track" className="p-2 text-white/75 hover:text-primary">⏭</button>
          <button type="button" aria-label="Repeat" className="p-3 text-white/75 hover:text-primary">↻</button>
        </div>

        <div className="yazh-fp-volume flex items-center justify-center gap-2 max-w-[200px] mx-auto pt-2">
          <span aria-hidden="true" className="text-zinc-300">🔊</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Volume"
            className="w-full h-2 accent-primary cursor-pointer rounded-lg bg-white/10"
          />
        </div>
      </main>
    </section>
  );
};
