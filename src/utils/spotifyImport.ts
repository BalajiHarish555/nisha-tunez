/**
 * Spotify import client (Phase 3).
 *
 * Talks to the backend's /integrations/spotify endpoints (OAuth connect,
 * status, playlist list, playlist tracks) and matches Spotify tracks to
 * playable Yazh catalog entries through the regular search API — the same
 * top-hit strategy the starter pack uses on Home.
 */

import api, { searchYouTubeTracks } from './api';
import type { Song } from '../hooks/usePlayerStore';

export interface SpotifyPlaylistSummary {
  id: string;
  name: string;
  description: string;
  artworkUrl: string;
  owner: string;
  trackCount: number;
  externalUrl: string;
}

export interface SpotifyTrack {
  name: string;
  artists: string;
  album: string;
  artworkUrl: string;
  durationMs: number;
  externalUrl: string;
}

export async function getSpotifyStatus(): Promise<{ connected: boolean }> {
  try {
    const res = (await api.get('/integrations/spotify/status')) as any;
    return { connected: res?.connected === true };
  } catch {
    return { connected: false };
  }
}

export async function getSpotifyAuthUrl(): Promise<string | null> {
  try {
    const res = (await api.get('/integrations/spotify/connect')) as any;
    return typeof res?.url === 'string' ? res.url : null;
  } catch {
    return null;
  }
}

export async function getSpotifyPlaylists(): Promise<SpotifyPlaylistSummary[]> {
  const res = (await api.get('/integrations/spotify/playlists')) as any;
  const list = Array.isArray(res?.playlists) ? res.playlists : [];
  return list.filter((p: any) => p && typeof p.id === 'string' && typeof p.name === 'string');
}

export async function getSpotifyPlaylistTracks(playlistId: string): Promise<SpotifyTrack[]> {
  const res = (await api.get(`/integrations/spotify/playlists/${encodeURIComponent(playlistId)}/tracks`)) as any;
  const list = Array.isArray(res?.tracks) ? res.tracks : [];
  return list.filter((t: any) => t && typeof t.name === 'string');
}

export interface SpotifyMatchResult {
  songs: Song[];
  matched: number;
  total: number;
}

function toSong(hit: any, fallbackArtist: string, fallbackArt: string): Song | null {
  if (!hit || typeof hit.id !== 'string' || typeof hit.title !== 'string') return null;
  const artist =
    typeof hit.artist === 'string' && hit.artist
      ? hit.artist
      : Array.isArray(hit.artists)
        ? hit.artists.filter((a: unknown) => typeof a === 'string').join(', ')
        : fallbackArtist;
  return {
    id: hit.id,
    title: hit.title,
    artist: artist || 'Unknown Artist',
    albumArt: hit.thumbnail || hit.albumArt || hit.artworkUrl || fallbackArt,
    source: hit.source || 'YouTube Music',
  };
}

/**
 * Match Spotify tracks to playable catalog songs. Top search hit wins;
 * misses are skipped (reported via matched/total). Waves of 4 keep the
 * backend happy; progress callback drives the import UI.
 */
export async function matchSpotifyTracks(
  tracks: SpotifyTrack[],
  opts: {
    limit?: number;
    onProgress?: (done: number, total: number) => void;
  } = {},
): Promise<SpotifyMatchResult> {
  const capped = tracks.slice(0, Math.max(1, Math.min(100, opts.limit ?? 30)));
  const songs: Song[] = [];
  const seen = new Set<string>();
  let done = 0;

  for (let i = 0; i < capped.length; i += 4) {
    const wave = capped.slice(i, i + 4);
    const resolved = await Promise.all(
      wave.map((t) =>
        searchYouTubeTracks(`${t.name} ${t.artists}`.trim()).then(
          (data) => ({ t, top: (Array.isArray(data) ? data : [])[0] }),
          () => ({ t, top: undefined as any }),
        ),
      ),
    );
    for (const { t, top } of resolved) {
      done++;
      opts.onProgress?.(done, capped.length);
      if (!top || seen.has(top.id)) continue;
      const song = toSong(top, t.artists, t.artworkUrl);
      if (!song) continue;
      seen.add(song.id);
      songs.push(song);
    }
  }

  return { songs, matched: songs.length, total: capped.length };
}
