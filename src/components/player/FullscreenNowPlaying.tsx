import React, { useEffect, useRef, useState, useMemo } from "react";
import { NowPlayingArtwork } from "./NowPlayingArtwork";
import { useShowMandala } from "./mandalaStore";
import { resolveSongVisualTheme } from "./songVisualTheme";
import { usePlayerStore } from "../../hooks/usePlayerStore";
import { Heart, Plus, Download, Cast, Share2, Volume2, VolumeX, Shuffle, SkipBack, Play, Pause, SkipForward, Repeat, ChevronDown, Sparkles, Mic2, Maximize2, Clock, ListMusic } from "lucide-react";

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

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty("--glow-1", theme.glowPrimaryRgb);
    el.style.setProperty("--glow-2", theme.glowSecondaryRgb);
    el.style.setProperty("--mandala-color", theme.mandalaColor);
  }, [theme]);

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
      className="fixed inset-0 z-[300] bg-[#070709] flex flex-col justify-between overflow-y-auto pb-8 select-none yazh-fullscreen-player yazh-now-playing-stage"
      aria-label="Now Playing"
    >
      {/* Top Header with perfectly even right-edge padding (pr-24) */}
      <header className="w-full max-w-6xl mx-auto pl-12 pr-24 pt-8 pb-3 flex items-center justify-between z-20">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onMinimize}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-md transition-all border border-white/15 cursor-pointer shadow-sm"
          >
            <ChevronDown className="w-4 h-4" /> Minimize
          </button>
          <button
            type="button"
            aria-label="Pop out mini player"
            className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-all border border-white/15 cursor-pointer flex items-center justify-center shadow-sm"
            title="Mini Player"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="text-[11px] font-extrabold tracking-widest text-zinc-300 uppercase">NOW PLAYING</span>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-all border border-white/15 cursor-pointer flex items-center justify-center shadow-sm"
            title="Sleep Timer"
          >
            <Clock className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="relative p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-all border border-white/15 cursor-pointer flex items-center justify-center shadow-sm"
            title="Queue"
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span className="absolute -top-1 -right-1 bg-primary text-black text-[9px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center shadow">11</span>
          </button>
          <button
            type="button"
            onClick={() => setShowMandala(!showMandala)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold backdrop-blur-md transition-all border cursor-pointer shadow-sm ${
              showMandala ? 'bg-primary/20 border-primary text-primary shadow-[0_0_12px_rgba(29,185,84,0.3)]' : 'bg-white/10 border-white/15 text-zinc-300 hover:bg-white/20'
            }`}
            aria-pressed={showMandala}
          >
            <Sparkles className="w-3.5 h-3.5" /> {showMandala ? "Mandala" : "Off"}
          </button>
        </div>
      </header>

      {/* Main Body */}
      <main className="w-full max-w-lg mx-auto px-4 flex flex-col items-center text-center space-y-4 my-auto z-10">
        {/* Artwork Stage */}
        <div className="w-full relative z-0">
          <NowPlayingArtwork
            coverUrl={activeSong.coverUrl}
            title={activeSong.title}
          />
        </div>

        {/* Track Details Card */}
        <div className="w-full max-w-md mx-auto relative z-[2] mt-6 bg-black/85 backdrop-blur-2xl border border-white/10 rounded-3xl p-5 shadow-2xl space-y-2">
          <h1 className="text-xl md:text-2xl font-black text-white tracking-tight truncate px-2 drop-shadow-md">{activeSong.title}</h1>
          <p className="text-sm font-semibold text-white/95 truncate px-2">{activeSong.artists}</p>

          <div className="flex items-center justify-center pt-1.5">
            <button
              type="button"
              onClick={onOpenLyrics}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 text-xs font-bold transition-all cursor-pointer shadow-md"
            >
              <Mic2 className="w-3.5 h-3.5" /> View Lyrics
            </button>
          </div>
        </div>

        {/* Primary & Secondary Action Button Row */}
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            aria-label="Like track"
            aria-pressed={isLiked}
            onClick={() => setIsLiked((prev) => !prev)}
            className={`h-12 w-12 rounded-full flex items-center justify-center shadow-lg transition-all cursor-pointer ${
              isLiked ? 'bg-primary text-black scale-105 shadow-[0_0_20px_rgba(29,185,84,0.6)] font-extrabold' : 'bg-white/15 hover:bg-white/25 border border-white/25 text-white'
            }`}
            title="Like"
          >
            <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            aria-label="Add to playlist"
            className="h-12 w-12 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white shadow-lg transition-transform hover:scale-105 cursor-pointer font-bold"
            title="Add to Playlist"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Download track"
            className="h-10 w-10 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-300 shadow transition-transform hover:scale-105 cursor-pointer"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Cast or output"
            className="h-10 w-10 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-300 shadow transition-transform hover:scale-105 cursor-pointer"
            title="Cast"
          >
            <Cast className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Share track"
            className="h-10 w-10 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-300 shadow transition-transform hover:scale-105 cursor-pointer"
            title="Share"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>

        {/* Scrubber / Progress Bar */}
        <div className="w-full space-y-1.5 pt-2">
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
            className="w-full h-2 accent-primary cursor-pointer rounded-lg bg-white/15 appearance-none focus:outline-none"
            aria-label="Seek track position"
          />
          <div className="flex justify-between items-center text-xs text-zinc-400 font-semibold px-0.5 tabular-nums">
            <span>{formatClock(currentTimeSec)}</span>
            <span>{formatClock(durationSec)}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center justify-center gap-6 md:gap-8 pt-2">
          <button type="button" aria-label="Shuffle" className="p-3 text-zinc-400 hover:text-white transition-colors cursor-pointer">
            <Shuffle className="w-5 h-5" />
          </button>
          <button type="button" aria-label="Previous track" className="p-2 text-zinc-200 hover:text-white transition-colors cursor-pointer">
            <SkipBack className="w-6 h-6 fill-current" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? "Pause" : "Play"}
            aria-pressed={isPlaying}
            onClick={togglePlay}
            className="w-18 h-18 rounded-full bg-white text-black font-extrabold flex items-center justify-center shadow-[0_0_30px_rgba(255,255,255,0.45)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
          >
            {isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
          </button>
          <button type="button" aria-label="Next track" className="p-2 text-zinc-200 hover:text-white transition-colors cursor-pointer">
            <SkipForward className="w-6 h-6 fill-current" />
          </button>
          <button type="button" aria-label="Repeat" className="p-3 text-zinc-400 hover:text-white transition-colors cursor-pointer">
            <Repeat className="w-5 h-5" />
          </button>
        </div>

        {/* Volume Control anchored with width exactly matching transport span */}
        <div className="flex items-center justify-center gap-3 w-full max-w-sm mx-auto px-2 pt-3 pb-4">
          <button
            type="button"
            onClick={() => setVolume(volume > 0 ? 0 : 0.7)}
            className="text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
            title={volume === 0 ? "Unmute" : "Mute"}
          >
            {volume === 0 ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-zinc-300" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Volume"
            className="w-full h-2 accent-primary cursor-pointer rounded-lg bg-white/15 appearance-none focus:outline-none"
          />
          <Volume2 className="w-4 h-4 text-zinc-400 shrink-0" />
        </div>
      </main>
    </section>
  );
};
