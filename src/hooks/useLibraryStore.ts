import { create } from 'zustand';
import { Song } from './usePlayerStore';
import { useAuthStore } from './useAuthStore';
import { usePlayerStore } from './usePlayerStore';
import { API_BASE_URL, getLocalTracks } from '../utils/api';

export interface LocalPlaylist {
  id: string;
  name: string;
  tracks: Song[];
  createdAt: number;
}

export interface LocalAudioFile {
  id: string;
  name: string;
  url: string;
  size: number;
}

const LIKES_KEY = 'aura-liked-ids';
const PLAYLISTS_KEY = 'aura-playlists';

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null;
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (key === PLAYLISTS_KEY && Array.isArray(parsed)) {
      return parsed.map((p: any) => ({
        ...p,
        tracks: Array.isArray(p.tracks) ? p.tracks : [],
      })) as unknown as T;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode
  }
}

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;

function schedulePush() {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    pushLibrary().catch(() => undefined);
  }, 1500);
}

async function authHeaders(): Promise<Record<string, string> | null> {
  const token = useAuthStore.getState().token;
  if (!token) return null;
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

async function resolveLikedSongs(ids: string[]): Promise<Song[]> {
  const recents = usePlayerStore.getState().recentlyPlayed;
  let local: Song[] = [];
  try {
    const data = await getLocalTracks();
    local = (data || []).map((t: any) => ({
      id: t.id,
      title: t.title,
      artist: (t.artists || []).map((a: any) => a.artist?.name).filter(Boolean).join(', ') || 'Local Artist',
      albumArt: t.artworkUrl || '',
      source: 'Local Catalog',
    }));
  } catch {
    local = [];
  }
  const pool = [...recents, ...local];
  const out: Song[] = [];
  for (const id of ids) {
    const hit = pool.find((s) => s.id === id);
    if (hit && !out.some((s) => s.id === id)) out.push(hit);
  }
  return out;
}

function applyMerged(merged: { liked: Song[]; playlists: LocalPlaylist[] }) {
  const lib = useLibraryStore.getState();
  const likedIds = (merged.liked || []).map((s: Song) => s.id).filter(Boolean);
  const playlists = Array.isArray(merged.playlists)
    ? merged.playlists.map((p: any) => ({
        ...p,
        tracks: Array.isArray(p.tracks) ? p.tracks : [],
      }))
    : [];
  writeJSON(LIKES_KEY, likedIds);
  writeJSON(PLAYLISTS_KEY, playlists);
  lib.setLikedIds(likedIds);
  lib.setPlaylists(playlists);
}

async function pushLibrary(): Promise<void> {
  const headers = await authHeaders();
  if (!headers) return;
  const lib = useLibraryStore.getState();
  const liked = await resolveLikedSongs(lib.likedIds);
  const res = await fetch(`${API_BASE_URL}/profiles/me/library`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ liked, playlists: lib.playlists }),
  });
  if (res.status === 401) {
    useAuthStore.getState().logout();
    return;
  }
  if (res.ok) applyMerged(await res.json());
}

async function pullLibrary(): Promise<void> {
  const headers = await authHeaders();
  if (!headers) return;
  const lib = useLibraryStore.getState();
  const res = await fetch(`${API_BASE_URL}/profiles/me/library`, { headers });
  if (res.status === 401) {
    useAuthStore.getState().logout();
    return;
  }
  if (!res.ok) return;
  const server = await res.json();
  const liked = await resolveLikedSongs(lib.likedIds);
  const merged = {
    liked: [...(server.liked || []), ...liked.filter((s) => !(server.liked || []).some((x: Song) => x.id === s.id))],
    playlists: [
      ...(server.playlists || []),
      ...lib.playlists.filter((p) => !(server.playlists || []).some((x: any) => x.id === p.id)),
    ],
  };
  applyMerged(merged);
  await pushLibrary();
}

export interface OfflineTrack {
  id: string;
  title: string;
  artist: string;
  albumArt: string;
  source: string;
  url: string;
  bytes: number;
  savedAt: number;
}

const OFFLINE_KEY = 'aura-offline-tracks';
const AUDIO_CACHE = 'yazh-audio-v1';

function loadOfflineTracks(): OfflineTrack[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(OFFLINE_KEY) : null;
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((t) => t && t.id && t.url) : [];
  } catch {
    return [];
  }
}

async function cacheAudioBlob(
  url: string,
  id: string,
  onProgress?: (loaded: number, total?: number) => void,
): Promise<number> {
  if (!('caches' in window)) throw new Error('Cache API unavailable');
  const cache = await caches.open(AUDIO_CACHE);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const contentType = res.headers.get('content-type') || 'audio/webm';
  const total = Number(res.headers.get('content-length') || '0') || undefined;
  if (!res.body || typeof (res.body as any).getReader !== 'function') {
    const blob = await res.blob();
    onProgress?.(blob.size, blob.size);
    await cache.put(`/offline-track-${id}`, new Response(blob, { headers: { 'Content-Type': contentType } }));
    return blob.size;
  }
  const reader = (res.body as ReadableStream<Uint8Array>).getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.length;
        onProgress?.(loaded, total);
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }
  const blob = new Blob(chunks as BlobPart[], { type: contentType });
  await cache.put(`/offline-track-${id}`, new Response(blob, { headers: { 'Content-Type': contentType } }));
  onProgress?.(blob.size, blob.size);
  return blob.size;
}

interface LibraryState {
  likedIds: string[];
  playlists: LocalPlaylist[];
  localFiles: LocalAudioFile[];
  offlineTracks: OfflineTrack[];

  toggleLike: (id: string) => void;
  isLiked: (id: string) => boolean;
  setLikedIds: (ids: string[]) => void;
  setPlaylists: (playlists: LocalPlaylist[]) => void;
  pullLibrary: () => Promise<void>;
  isOffline: (id: string) => boolean;
  offlineProgress: Record<string, number>;
  saveOffline: (song: Song, url: string, onProgress?: (loaded: number, total?: number) => void, proxyUrl?: string) => Promise<'saved' | 'failed'>;
  verifyOffline: (id: string) => Promise<boolean>;
  removeOffline: (id: string) => Promise<void>;
  createPlaylist: (name: string) => LocalPlaylist;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (playlistId: string, songs: Song[]) => void;
  removeFromPlaylist: (playlistId: string, trackId: string) => void;
  importM3U: (text: string, name: string, catalog: Song[]) => { playlist: LocalPlaylist; matched: number; total: number };
  addLocalFiles: (files: File[]) => LocalAudioFile[];
  clearLocalFiles: () => void;
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  likedIds: readJSON<string[]>(LIKES_KEY, []),
  playlists: readJSON<LocalPlaylist[]>(PLAYLISTS_KEY, []),
  localFiles: [],
  offlineTracks: loadOfflineTracks(),

  isOffline: (id) => get().offlineTracks.some((t) => t.id === id),

  offlineProgress: {},

  // Browsers can evict Cache Storage under pressure while localStorage
  // entries survive — an entry alone doesn't prove bytes exist. Verify
  // against the cache before trusting the tick.
  verifyOffline: async (id) => {
    if (!get().offlineTracks.some((t) => t.id === id)) return false;
    try {
      if (!('caches' in window)) return false;
      const cache = await caches.open(AUDIO_CACHE);
      const hit = await cache.match(`/offline-track-${id}`);
      if (!hit) return false;
      const blob = await hit.blob();
      return blob.size > 0;
    } catch {
      return false;
    }
  },

  saveOffline: async (song, url, onProgress, proxyUrl) => {
    if (get().offlineTracks.some((t) => t.id === song.id)) return 'saved';
    set((s) => ({ offlineProgress: { ...s.offlineProgress, [song.id]: 0 } }));
    const report = (loaded: number, total?: number) => {
      const pct = total && total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : -1;
      set((s) => ({ offlineProgress: { ...s.offlineProgress, [song.id]: pct } }));
      onProgress?.(loaded, total);
    };
    // Direct upstream URLs usually lack CORS headers, so a browser fetch
    // fails even though the <audio> element plays them. The same-origin
    // proxy always fetches cleanly — try it whenever the direct URL fails.
    const candidates = [url, ...(proxyUrl && proxyUrl !== url ? [proxyUrl] : [])];
    let bytes = 0;
    let saved = false;
    try {
      for (const candidate of candidates) {
        try {
          bytes = await cacheAudioBlob(candidate, song.id, report);
          saved = true;
          break;
        } catch {
          // try the next candidate
        }
      }
      if (!saved) throw new Error('all candidates failed');
      // Read-back: only declare victory if the bytes are really in cache.
      const cache = await caches.open(AUDIO_CACHE);
      const stored = await cache.match(`/offline-track-${song.id}`);
      const storedBlob = stored ? await stored.blob().catch(() => null) : null;
      if (!storedBlob || storedBlob.size === 0) {
        await cache.delete(`/offline-track-${song.id}`).catch(() => undefined);
        throw new Error('verify failed');
      }
      const entry: OfflineTrack = {
        id: song.id,
        title: song.title,
        artist: song.artist,
        albumArt: song.albumArt,
        source: song.source || 'Offline',
        url: `/offline-track-${song.id}`,
        bytes: storedBlob.size,
        savedAt: Date.now(),
      };
      const next = [entry, ...get().offlineTracks].slice(0, 100);
      writeJSON(OFFLINE_KEY, next);
      set((s) => {
        const offlineProgress = { ...s.offlineProgress };
        delete offlineProgress[song.id];
        return { offlineTracks: next, offlineProgress };
      });
      return 'saved';
    } catch {
      set((s) => {
        const offlineProgress = { ...s.offlineProgress };
        delete offlineProgress[song.id];
        return { offlineProgress };
      });
      return 'failed';
    }
  },

  removeOffline: async (id) => {
    const entry = get().offlineTracks.find((t) => t.id === id);
    if (entry) {
      try {
        const cache = await caches.open(AUDIO_CACHE);
        await cache.delete(entry.url);
      } catch {
        // ignore
      }
    }
    const next = get().offlineTracks.filter((t) => t.id !== id);
    writeJSON(OFFLINE_KEY, next);
    set((s) => {
      const offlineProgress = { ...s.offlineProgress };
      delete offlineProgress[id];
      return { offlineTracks: next, offlineProgress };
    });
  },

  toggleLike: (id) => {
    const liked = get().likedIds.includes(id);
    const next = liked
      ? get().likedIds.filter((x) => x !== id)
      : [...get().likedIds, id];
    writeJSON(LIKES_KEY, next);
    set({ likedIds: next });
    schedulePush();
  },

  setLikedIds: (ids) => set({ likedIds: ids }),
  setPlaylists: (playlists) =>
    set({
      playlists: (playlists || []).map((p: any) => ({
        ...p,
        tracks: Array.isArray(p.tracks) ? p.tracks : [],
      })),
    }),
  pullLibrary: () => pullLibrary(),

  isLiked: (id) => get().likedIds.includes(id),

  createPlaylist: (name) => {
    const playlist: LocalPlaylist = {
      id: uid(),
      name: name.trim() || 'Untitled Playlist',
      tracks: [],
      createdAt: Date.now(),
    };
    const next = [playlist, ...get().playlists];
    writeJSON(PLAYLISTS_KEY, next);
    set({ playlists: next });
    schedulePush();
    return playlist;
  },

  deletePlaylist: (id) => {
    const next = get().playlists.filter((p) => p.id !== id);
    writeJSON(PLAYLISTS_KEY, next);
    set({ playlists: next });
    schedulePush();
  },

  addToPlaylist: (playlistId, songs) => {
    const next = get().playlists.map((p) => {
      if (p.id !== playlistId) return p;
      const tracks = Array.isArray(p.tracks) ? p.tracks : [];
      const existing = new Set(tracks.map((t) => t.id));
      return { ...p, tracks: [...tracks, ...songs.filter((s) => !existing.has(s.id))] };
    });
    writeJSON(PLAYLISTS_KEY, next);
    set({ playlists: next });
    schedulePush();
  },

  removeFromPlaylist: (playlistId, trackId) => {
    const next = get().playlists.map((p) => {
      if (p.id !== playlistId) return p;
      const tracks = Array.isArray(p.tracks) ? p.tracks : [];
      return { ...p, tracks: tracks.filter((t) => t.id !== trackId) };
    });
    writeJSON(PLAYLISTS_KEY, next);
    set({ playlists: next });
    schedulePush();
  },

  importM3U: (text, name, catalog) => {
    const wanted: string[] = [];
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      const ext = line.match(/^#EXTINF:[^,]*,(.+)$/i);
      if (ext) {
        wanted.push(ext[1].trim());
      } else if (!line.startsWith('#')) {
        const stem = line.split('/').pop()?.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
        if (stem) wanted.push(stem);
      }
    }
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const matched: Song[] = [];
    for (const w of wanted) {
      const nw = norm(w);
      if (!nw) continue;
      const hit = catalog.find(
        (c) => norm(c.title) === nw || (nw.length > 3 && norm(c.title).includes(nw)),
      );
      if (hit && !matched.some((m) => m.id === hit.id)) matched.push(hit);
    }
    const playlist: LocalPlaylist = { id: uid(), name: name.trim() || 'Imported Playlist', tracks: matched, createdAt: Date.now() };
    const next = [playlist, ...get().playlists];
    writeJSON(PLAYLISTS_KEY, next);
    set({ playlists: next });
    schedulePush();
    return { playlist, matched: matched.length, total: wanted.length };
  },

  addLocalFiles: (files) => {
    const audio = files.filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|flac|ogg|m4a|aac)$/i.test(f.name));
    const entries: LocalAudioFile[] = audio.map((f) => ({
      id: uid(),
      name: f.name.replace(/\.[a-z0-9]+$/i, ''),
      url: URL.createObjectURL(f),
      size: f.size,
    }));
    set((s) => ({ localFiles: [...entries, ...s.localFiles] }));
    return entries;
  },

  clearLocalFiles: () => {
    for (const f of get().localFiles) {
      try {
        URL.revokeObjectURL(f.url);
      } catch {
        // ignore
      }
    }
    set({ localFiles: [] });
  },
}));
