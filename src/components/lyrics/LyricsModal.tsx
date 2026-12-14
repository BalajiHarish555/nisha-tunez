import React, { useState, useEffect, useMemo } from 'react';
import { X, MicOff, Search, Play, Pause } from 'lucide-react';
import { formatArtist } from '../../utils/format';
import { API_BASE_URL } from '../../utils/api';
import { useT } from '../../i18n/useT';
import { KaraokeLyrics, parseLRC, KaraokeLine } from './KaraokeLyrics';
import { usePlayerStore } from '../../hooks/usePlayerStore';

interface LyricsModalProps {
  artist: string;
  track: string;
  onClose: () => void;
}

const LyricsModal: React.FC<LyricsModalProps> = ({ artist, track, onClose }) => {
  const t = useT();
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [synced, setSynced] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const setProgress = usePlayerStore((s) => s.setProgress);

  const formatTime = (secs: number) => {
    if (!Number.isFinite(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const cleanTrackTitle = (title: string): string => {
    if (!title) return '';
    return title.replace(/\s*\(From.*?\)/gi, '').replace(/\s*\[.*?\]/g, '').trim();
  };

  const formattedArtist = formatArtist(artist);
  const displayTitle = cleanTrackTitle(track);

  useEffect(() => {
    let cancelled = false;
    const ctrl = new AbortController();
    const timeout = window.setTimeout(() => {
      try {
        ctrl.abort();
      } catch {}
    }, 12000);

    const fetchLyrics = async () => {
      if (!artist || !track) {
        setError(t('lyrics_missing_params'));
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setSynced(null);

      try {
        const response = await fetch(
          `${API_BASE_URL}/lyrics?artist=${encodeURIComponent(formattedArtist)}&track=${encodeURIComponent(displayTitle)}`,
          { signal: ctrl.signal },
        );

        if (!response.ok) {
          throw new Error(t('lyrics_error_fetch'));
        }

        const data = await response.json();
        if (cancelled) return;

        if (data.lyrics) {
          setLyrics(data.lyrics);
          setSynced(typeof data.synced === 'string' && data.synced ? data.synced : null);
        } else if (data.error) {
          setError(data.error);
          setLyrics(null);
        } else {
          setError(t('lyrics_not_found'));
          setLyrics(null);
        }
      } catch (err: any) {
        if (cancelled || err?.name === 'AbortError') return;
        setError(t('lyrics_error_fetch'));
        setLyrics(null);
      } finally {
        window.clearTimeout(timeout);
        if (!cancelled) setLoading(false);
      }
    };

    fetchLyrics();
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      try {
        ctrl.abort();
      } catch {}
    };
  }, [artist, track]);

  const karaokeLines: KaraokeLine[] | null = useMemo(
    () => (synced ? parseLRC(synced) : null),
    [synced],
  );

  if (loading) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-2xl lyrics-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-zinc-950/90 border border-white/10 rounded-3xl p-8 max-w-md w-full mx-4 relative text-center text-white shadow-2xl backdrop-blur-3xl">
          <button
            onClick={onClose}
            aria-label={t('lyrics_close')}
            className="lyrics-modal-close absolute top-5 right-5 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex flex-col items-center justify-center space-y-4 py-6">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
            <span className="text-sm text-zinc-400 font-medium">{t('lyrics_loading')}</span>
          </div>
        </div>
      </div>
    );
  }

  if (error || !lyrics) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-2xl lyrics-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-zinc-950/90 border border-white/10 rounded-3xl p-8 max-w-lg w-full mx-4 relative text-white shadow-2xl backdrop-blur-3xl">
          <button
            onClick={onClose}
            aria-label={t('lyrics_close')}
            className="lyrics-modal-close absolute top-5 right-5 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="text-center space-y-6 py-6">
            <div className="w-16 h-16 mx-auto rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400 shadow-inner">
              <MicOff className="w-8 h-8 text-primary/70" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight">{displayTitle}</h2>
              <p className="text-sm text-zinc-400">{formattedArtist}</p>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/5 space-y-1">
              <h3 className="font-semibold text-zinc-200">{t('lyrics_unavailable')}</h3>
              <p className="text-xs text-zinc-400">{t('lyrics_unavailable_hint')}</p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => {
                  window.open(`https://www.google.com/search?q=${encodeURIComponent(displayTitle + ' ' + formattedArtist + ' lyrics')}`, '_blank');
                }}
                className="flex-1 py-3 bg-white/10 hover:bg-white/20 text-zinc-100 border border-white/15 rounded-2xl flex items-center justify-center gap-2 transition-all font-medium text-sm backdrop-blur-md cursor-pointer shadow-md"
              >
                <Search className="w-4 h-4 text-primary" />
                <span>{t('lyrics_search_web')}</span>
              </button>
              <button
                onClick={onClose}
                className="px-6 py-3 bg-primary text-black font-bold rounded-2xl hover:opacity-90 transition-opacity text-sm cursor-pointer shadow-lg"
              >
                {t('lyrics_close')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-2xl lyrics-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lyrics-modal-card bg-zinc-950/85 border border-white/15 rounded-3xl p-8 max-w-2xl w-full mx-4 relative text-white shadow-[0_30px_90px_rgba(0,0,0,0.9)] max-h-[85vh] flex flex-col overflow-hidden backdrop-blur-3xl">
        {/* Dynamic Track-Reactive Ambient Glow & Album Art Backdrop */}
        <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none -z-10">
          {currentSong?.albumArt && (
            <>
              <div
                className="absolute inset-0 bg-cover bg-center filter blur-[90px] opacity-35 scale-125"
                style={{ backgroundImage: `url(${currentSong.albumArt})` }}
              />
              <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-[100px] pointer-events-none animate-pulse" />
              <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-600/20 rounded-full blur-[100px] pointer-events-none animate-pulse" />
            </>
          )}
          <div className="absolute inset-0 bg-black/80 backdrop-blur-3xl" />
        </div>

        <button
          onClick={onClose}
          aria-label={t('lyrics_close')}
          className="lyrics-modal-close absolute top-6 right-6 z-20 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-zinc-300 hover:text-white transition-colors cursor-pointer border border-white/15 shadow-md"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1 mb-4 flex-shrink-0 pr-12">
          <h2 className="text-2xl font-black tracking-tight truncate drop-shadow-md">{displayTitle}</h2>
          <p className="text-sm font-medium text-zinc-300 truncate">{formattedArtist}</p>
        </div>

        {/* Lyrics View with Top & Bottom Edge Vignette Masks */}
        <div 
          className="flex-1 min-h-0 py-2 relative"
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 82%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 82%, transparent 100%)',
          }}
        >
          {karaokeLines ? (
            <KaraokeLyrics
              lines={karaokeLines}
              storageKey={`${formattedArtist}::${displayTitle}`}
            />
          ) : (
            <div className="lyrics-modal-content lyrics-scroll-container h-full overflow-y-auto pr-2 space-y-6 leading-relaxed text-center py-8 select-none">
              {lyrics.split('\n').map((line, index) => (
                <p key={index} className="lyric-line lyrics-line font-medium text-lg md:text-xl text-zinc-300 hover:text-white transition-colors">
                  {line || '\u00A0'}
                </p>
              ))}
              <div className="h-24" />
            </div>
          )}
        </div>

        {/* Bottom Mini-Bar with glowing progress fill & sleek hover thumb */}
        <div className="flex-shrink-0 mt-4 pt-3 pb-2 border-t border-white/10 flex items-center gap-4 bg-black/60 backdrop-blur-2xl px-5 py-3 rounded-2xl shadow-xl">
          <button
            onClick={togglePlay}
            className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-lg flex-shrink-0 font-extrabold"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <span className="text-xs font-mono text-zinc-400 w-10 text-right tabular-nums">{formatTime(currentTime)}</span>
          <div
            className="flex-1 h-5 bg-transparent rounded-full relative cursor-pointer group flex items-center"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pos = (e.clientX - rect.left) / rect.width;
              if (duration > 0) setProgress(pos * duration);
            }}
          >
            <div className="w-full h-2 group-hover:h-3 bg-white/10 rounded-full overflow-hidden transition-all relative my-auto shadow-inner">
              <div
                className="h-full bg-primary shadow-[0_0_12px_rgba(29,185,84,0.8)] rounded-full relative group-hover:brightness-110 transition-all"
                style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
              />
            </div>
            <div
              className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-[0_0_15px_rgba(255,255,255,0.9)] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none scale-90 group-hover:scale-100"
              style={{ left: `calc(${duration > 0 ? (currentTime / duration) * 100 : 0}% - 8px)` }}
            />
          </div>
          <span className="text-xs font-mono text-zinc-400 w-10 tabular-nums">{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  );
};

export default LyricsModal;
