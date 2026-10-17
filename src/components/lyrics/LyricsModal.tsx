import React, { useState, useEffect, useMemo } from 'react';
import { X, Music, MicOff, Search, RefreshCw } from 'lucide-react';
import { formatArtist } from '../../utils/format';
import { API_BASE_URL } from '../../utils/api';
import { useT } from '../../i18n/useT';
import { KaraokeLyrics, parseLRC, KaraokeLine } from './KaraokeLyrics';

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

  const cleanTrackTitle = (title: string): string => {
    if (!title) return '';
    return title.replace(/\s*\(From.*?\)/gi, '').replace(/\s*\[.*?\]/g, '').trim();
  };

  const formattedArtist = formatArtist(artist);
  const displayTitle = cleanTrackTitle(track);

  useEffect(() => {
    let cancelled = false;
    const ctrl = new AbortController();
    // Hard cap: without it a hung upstream leaves the spinner up forever.
    // Abort lands in the catch (AbortError) and renders the empty state.
    const timeout = window.setTimeout(() => {
      try {
        ctrl.abort();
      } catch {
        // ignore
      }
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
        console.error('Lyrics fetch error:', err);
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
      } catch {
        // ignore
      }
    };
  }, [artist, track]);

  const karaokeLines: KaraokeLine[] | null = useMemo(
    () => (synced ? parseLRC(synced) : null),
    [synced],
  );

  if (loading) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md lyrics-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-[#1e1e1e] border border-white/10 rounded-2xl p-8 max-w-md w-full mx-4 relative text-center text-white shadow-2xl">
          <button
            onClick={onClose}
            aria-label={t('lyrics_close')}
            className="lyrics-modal-close absolute top-5 right-5"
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
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md lyrics-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-[#1e1e1e] border border-white/10 rounded-2xl p-8 max-w-lg w-full mx-4 relative text-white shadow-2xl">
          <button
            onClick={onClose}
            aria-label={t('lyrics_close')}
            className="lyrics-modal-close absolute top-5 right-5"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="text-center space-y-6 py-6">
            <div className="w-16 h-16 mx-auto rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400">
              <MicOff className="w-8 h-8 text-primary/70" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight">{displayTitle}</h2>
              <p className="text-sm text-zinc-400">{formattedArtist}</p>
            </div>

            <div className="p-4 rounded-xl bg-white/[0.04] border border-white/5 space-y-1">
              <h3 className="font-semibold text-zinc-200">{t('lyrics_unavailable')}</h3>
              <p className="text-xs text-zinc-400">{t('lyrics_unavailable_hint')}</p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => {
                  window.open(`https://www.google.com/search?q=${encodeURIComponent(displayTitle + ' ' + formattedArtist + ' lyrics')}`, '_blank');
                }}
                className="flex-1 py-3 bg-white/10 hover:bg-white/20 text-zinc-100 border border-white/15 rounded-xl flex items-center justify-center gap-2 transition-all font-medium text-sm backdrop-blur-md"
              >
                <Search className="w-4 h-4 text-primary" />
                <span>{t('lyrics_search_web')}</span>
              </button>
              <button
                onClick={onClose}
                className="px-6 py-3 bg-primary text-black font-semibold rounded-xl hover:opacity-90 transition-opacity text-sm"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md lyrics-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lyrics-modal-card bg-[#1e1e1e] border border-white/10 rounded-2xl p-8 max-w-2xl w-full mx-4 relative text-white shadow-2xl max-h-[85vh] flex flex-col">
        <button
          onClick={onClose}
          aria-label={t('lyrics_close')}
          className="lyrics-modal-close absolute top-5 right-5 z-10"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-2 mb-6 flex-shrink-0 pr-12">
          <h2 className="text-2xl font-bold tracking-tight truncate">{displayTitle}</h2>
          <p className="text-sm text-zinc-400 truncate">{formattedArtist}</p>
        </div>

        {karaokeLines ? (
          <div className="flex-1 min-h-0 py-2">
            <KaraokeLyrics
              lines={karaokeLines}
              storageKey={`${formattedArtist}::${displayTitle}`}
            />
          </div>
        ) : (
          <div className="lyrics-modal-content lyrics-scroll-container flex-1 overflow-y-auto pr-2 space-y-4 leading-relaxed text-center py-4">
            {lyrics.split('\n').map((line, index) => (
              <p key={index} className="lyric-line lyrics-line font-medium tracking-wide hover:text-white transition-colors">
                {line || '\u00A0'}
              </p>
            ))}
            {/* Keeps the final line clear of the container's bottom fade mask */}
            <div className="h-14" />
          </div>
        )}
      </div>
    </div>
  );
};

export default LyricsModal;
