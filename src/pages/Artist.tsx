import React, { useEffect, useState } from 'react';
import { Play, Loader2, UserX, UserPlus, UserCheck } from 'lucide-react';
import { searchYouTubeTracks } from '../utils/api';
import { usePlayerStore, reportHistorySignal, Song } from '../hooks/usePlayerStore';
import { useAuthStore } from '../hooks/useAuthStore';
import { useNavStore } from '../hooks/useNavStore';
import { useT } from '../i18n/useT';
import { formatArtist } from '../utils/format';
import { SongTableRow } from './Library';

// Curiosity signal throttle — one artist_view per artist per30min, bounded.
const artistViewSeen = new Map<string, number>();
const ARTIST_VIEW_TTL_MS = 30 * 60 * 1000;

function reportArtistView(name: string) {
  const key = name.trim().toLowerCase();
  if (!key) return;
  const now = Date.now();
  const last = artistViewSeen.get(key) || 0;
  if (now - last < ARTIST_VIEW_TTL_MS) return;
  artistViewSeen.set(key, now);
  if (artistViewSeen.size > 200) {
    const oldest = artistViewSeen.keys().next().value;
    if (oldest !== undefined) artistViewSeen.delete(oldest);
  }
  reportHistorySignal('artist_view', {
    id: `artist-view:${key.replace(/[^a-z0-9_-]/g, '').slice(0, 64)}`,
    title: `Artist profile: ${name}`,
    artist: name,
  });
}

export const ArtistPage = () => {
  const t = useT();
  const artistFocus = useNavStore((s) => s.artistFocus);
  const [tracks, setTracks] = useState<Song[]>([]);
  const [loading, setLoading] = useState(false);
  const [following, setFollowing] = useState(false);
  const token = useAuthStore((s) => s.token);
  const playSong = usePlayerStore((s) => s.playSong);

  useEffect(() => {
    if (!artistFocus) return;
    let cancelled = false;
    setLoading(true);
    setTracks([]);
    searchYouTubeTracks(artistFocus)
      .then((data) => {
        if (cancelled) return;
        const mapped: Song[] = (data || []).map((item: any) => ({
          id: item.id,
          title: item.title,
          artist: formatArtist(item.artists || artistFocus),
          album: artistFocus,
          albumArt: item.thumbnail || '',
          color: '#27272a',
          source: 'YouTube Music',
        }));
        setTracks(mapped);
      })
      .catch(() => {
        if (!cancelled) setTracks([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [artistFocus]);

  // Follow state — feeds a first-class taste signal (follow weight decays
  // slower than a play). Names match case-insensitively because the artist
  // page is keyed by display name, not catalog id.
  useEffect(() => {
    if (!artistFocus || !token) {
      setFollowing(false);
      return;
    }    let cancelled = false;
    useAuthStore
      .getState()
      .authFetch('/library/artists')
      .then(async (res) => {
        if (cancelled || !res.ok) return;
        const data = await res.json();
        const list: any[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.artists)
            ? data.artists
            : [];
        const names = list
          .map((a) => (typeof a === 'string' ? a : a?.name))
          .filter((n): n is string => typeof n === 'string' && !!n);
        setFollowing(names.some((n) => n.toLowerCase() === artistFocus.toLowerCase()));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [artistFocus, token]);

  // Curiosity signal: opening an artist profile counts as taste input
  // (throttled inside reportArtistView — logged-out calls no-op too).
  useEffect(() => {
    if (artistFocus) reportArtistView(artistFocus);
  }, [artistFocus]);

  const toggleFollow = async () => {
    if (!artistFocus || !token) return;
    const next = !following;
    setFollowing(next); // optimistic — revert on failure
    try {
      const res = await useAuthStore.getState().authFetch(
        `/library/artists/${encodeURIComponent(artistFocus)}/follow`,
        { method: next ? 'POST' : 'DELETE' },
      );
      if (!res.ok) throw new Error(`follow failed: ${res.status}`);
    } catch {
      setFollowing(!next);
    }
  };

  if (!artistFocus) {
    return (
      <div className="px-4 py-6 md:px-8 md:py-10 max-w-7xl mx-auto space-y-4 text-center py-24">
        <UserX className="w-12 h-12 mx-auto text-secondary/40" />
        <p className="text-secondary">{t('artist_pick_hint')}</p>
      </div>
    );
  }

  return (
    <div className="px-4 py-6 md:px-8 md:py-10 max-w-7xl mx-auto space-y-8">
      <header className="flex items-center gap-5">
        <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-3xl md:text-4xl font-bold text-primary flex-shrink-0">
          {artistFocus.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-secondary uppercase tracking-widest">{t('artist_title')}</p>
          <h1 className="text-3xl md:text-4xl font-bold truncate">{artistFocus}</h1>
          {!loading && tracks.length > 0 && (
            <p className="text-sm text-secondary mt-1">
              {tracks.length} {t('artist_top_tracks')}
            </p>
          )}
        </div>
        {tracks.length > 0 && (
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              onClick={() => playSong(tracks[0], tracks, true)}
              className="flex items-center gap-2 px-5 py-3 bg-primary text-black rounded-full text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <Play className="w-4 h-4 fill-current" /> {t('artist_play')}
            </button>
            {token && (
              <button
                onClick={toggleFollow}
                aria-pressed={following}
                className={`flex items-center gap-2 px-4 py-3 rounded-full text-sm font-semibold border transition-colors ${
                  following
                    ? 'bg-white/10 border-white/20 text-primary hover:bg-white/15'
                    : 'border-white/15 text-secondary hover:text-white hover:border-white/30'
                }`}
              >
                {following ? (
                  <>
                    <UserCheck className="w-4 h-4" /> {t('artist_following')}
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" /> {t('artist_follow')}
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-secondary">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">{t('artist_loading')}</span>
        </div>
      ) : tracks.length === 0 ? (
        <p className="text-sm text-secondary py-8 text-center">{t('artist_empty')}</p>
      ) : (
            <div className="space-y-2">
              {tracks.map((song) => (
                <SongTableRow key={song.id} song={song} showLike queue={tracks} refreshRelated />
              ))}
            </div>
      )}
    </div>
  );
};
