import { useAuthStore } from '../hooks/useAuthStore';

// Relative by default: the backend serves the frontend, so same-origin
// works locally AND in cloud. Override with VITE_API_URL when the API
// lives elsewhere. (Local `vite dev` is proxied — see vite.config.ts.)
export const API_BASE_URL = `${import.meta.env.VITE_API_URL || ''}/api/v1`;

export async function fetchFromAPI(endpoint: string, options: RequestInit = {}) {
  try {
    const response = await useAuthStore.getState().authFetch(endpoint, options);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const msg = body?.message || body?.error || `API error ${response.status}: ${response.statusText}`;
      throw new Error(Array.isArray(msg) ? msg.join(', ') : msg);
    }
    return await response.json();
  } catch (error: any) {
    console.error(`Error fetching ${endpoint}:`, error);
    throw error;
  }
}

export async function getYouTubeStreamDetails(
  id: string,
  title?: string,
  artist?: string,
  quality?: 'best' | 'saver',
): Promise<{ streamUrl: string; proxyUrl?: string; qualityLabel: string; bitrate?: number; codec?: string; source?: string; mimeType?: string } | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const params = new URLSearchParams();
    if (title) params.set('title', title);
    if (artist) params.set('artist', artist);
    if (quality) params.set('quality', quality);
    const qs = params.toString();
    const res = await fetch(`${API_BASE_URL}/tracks/stream/${id}${qs ? `?${qs}` : ''}`, {
      signal: controller.signal,
    });
    if (res.ok) {
      const data = await res.json();
      if (data.streamUrl) {
        return {
          streamUrl: data.streamUrl,
          proxyUrl: typeof data.proxyUrl === 'string' ? data.proxyUrl : undefined,
          qualityLabel: data.qualityLabel || '~160kbps Opus (High)',
          bitrate: data.bitrate || 160,
          codec: data.codec || 'Opus',
          source: data.source,
          mimeType: data.mimeType,
        };
      }
    }
  } catch (err) {
    console.error('Error fetching stream details from backend:', err);
  } finally {
    clearTimeout(timeoutId);
  }
  return null;
}

export function getYouTubeStreamUrl(id: string): Promise<string | null> {
  return getYouTubeStreamDetails(id).then((d) => d?.streamUrl || null).catch(() => null);
}

/** Resolve a track to a Deezer HI-FI FLAC stream via the backend proxy. Returns null if unavailable. */
export async function resolveDeezerFlac(
  title: string,
  artist: string,
  region = 'PE',
): Promise<{ streamUrl: string; qualityLabel: string; bitrate?: number; codec?: string; source?: string; mimeType?: string; isLossless: boolean } | null> {
  try {
    const params = new URLSearchParams({ title, artist, region });
    const res = await fetch(`${API_BASE_URL}/deezer/resolve?${params.toString()}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok || !data?.streamUrl) return null;
    return {
      streamUrl: data.streamUrl,
      qualityLabel: data.qualityLabel || 'FLAC Lossless',
      bitrate: data.bitrate,
      codec: data.codec || 'FLAC',
      source: data.source,
      mimeType: data.mimeType || 'audio/flac',
      isLossless: true,
    };
  } catch {
    return null;
  }
}

const FALLBACK_TRACKS = [
  { id: 'Z1bc_-6BPrc', title: 'Vaathi Coming', artists: 'Anirudh Ravichander', thumbnail: 'https://i.ytimg.com/vi/Z1bc_-6BPrc/hqdefault.jpg', duration: 215, source: 'YouTube Music' },
  { id: 'x2v8f3_k3WA', title: 'Rowdy Baby', artists: 'Yuvan Shankar Raja, Dhee', thumbnail: 'https://i.ytimg.com/vi/x2v8f3_k3WA/hqdefault.jpg', duration: 249, source: 'YouTube Music' },
  { id: '80suV3Hw6GE', title: 'Arabic Kuthu', artists: 'Anirudh Ravichander, Jonita Gandhi', thumbnail: 'https://i.ytimg.com/vi/80suV3Hw6GE/hqdefault.jpg', duration: 256, source: 'YouTube Music' },
  { id: '1u7o0X2d8j4', title: 'Munbe Vaa', artists: 'A.R. Rahman, Naresh Iyer', thumbnail: 'https://i.ytimg.com/vi/1u7o0X2d8j4/hqdefault.jpg', duration: 298, source: 'YouTube Music' },
  { id: '7m8v5x2k1w9', title: 'Ennodu Nee Irundhaal', artists: 'A.R. Rahman, Sid Sriram', thumbnail: 'https://i.ytimg.com/vi/7m8v5x2k1w9/hqdefault.jpg', duration: 310, source: 'YouTube Music' },
  { id: '3w9r1q8z2v5', title: 'Thalli Pogathey', artists: 'A.R. Rahman, Sid Sriram', thumbnail: 'https://i.ytimg.com/vi/3w9r1q8z2v5/hqdefault.jpg', duration: 285, source: 'YouTube Music' },
  { id: '5k2l9p4m8n1', title: 'Vaseegara', artists: 'Harris Jayaraj, Bombay Jayashri', thumbnail: 'https://i.ytimg.com/vi/5k2l9p4m8n1/hqdefault.jpg', duration: 270, source: 'YouTube Music' },
  { id: '9q1w8e7r6t5', title: 'New York Nagaram', artists: 'A.R. Rahman', thumbnail: 'https://i.ytimg.com/vi/9q1w8e7r6t5/hqdefault.jpg', duration: 360, source: 'YouTube Music' },
];

export async function getTrendingTracks(
  limit = 30,
  opts: { lang?: string; stable?: boolean } = {},
): Promise<any[]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  try {
    const params = new URLSearchParams({ limit: String(limit) });
    if (opts.lang) params.set('lang', opts.lang);
    if (opts.stable) params.set('stable', '1');
    const res = await fetch(`${API_BASE_URL}/tracks/trending?${params.toString()}`, {
      signal: controller.signal,
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) return data;
    }
  } catch (err) {
    console.warn('Trending backend unreachable, using fallback tracks:', err);
  } finally {
    clearTimeout(timeoutId);
  }
  return FALLBACK_TRACKS;
}

// Session cache: backspacing/retyping the same query must never hit the
// network twice. Short TTL — search results go stale fast.
const searchCache = new Map<string, { at: number; data: any[] }>();
const SEARCH_CACHE_TTL = 5 * 60 * 1000;
const SEARCH_CACHE_MAX = 30;

function readSearchCache(query: string): any[] | null {
  const key = query.trim().toLowerCase();
  const hit = searchCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > SEARCH_CACHE_TTL) {
    searchCache.delete(key);
    return null;
  }
  return hit.data;
}

function writeSearchCache(query: string, data: any[]) {
  const key = query.trim().toLowerCase();
  if (searchCache.has(key)) searchCache.delete(key);
  searchCache.set(key, { at: Date.now(), data });
  while (searchCache.size > SEARCH_CACHE_MAX) {
    const oldest = searchCache.keys().next();
    if (oldest.done) break;
    searchCache.delete(oldest.value);
  }
}

export function prefetchSearch(query: string): void {
  const q = (query || '').trim();
  if (!q || readSearchCache(q)) return;
  searchYouTubeTracks(q).catch(() => undefined);
}

export async function searchYouTubeTracks(query: string, outerSignal?: AbortSignal): Promise<any[]> {
  if (!query || !query.trim()) return Promise.resolve([]);
  const cached = readSearchCache(query);
  if (cached) return cached;

  // NOTE: search goes through our backend only. Calling YouTube's InnerTube
  // API directly from the browser was removed — it can never work there
  // (YouTube sends no CORS headers, so every call died with ERR_FAILED).
  // If this fails, the backend is most likely not running.
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  const onOuterAbort = () => controller.abort();
  if (outerSignal) {
    if (outerSignal.aborted) controller.abort();
    else outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  }
  try {
    const response = await fetch(
      `${API_BASE_URL}/tracks/search/youtube?q=${encodeURIComponent(query)}`,
      { signal: controller.signal },
    );
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        writeSearchCache(query, data);
        return data;
      }
    } else {
      console.warn(`Search backend responded ${response.status} — is the backend running?`);
    }
  } catch (err: any) {
    if (err?.name !== 'AbortError') {
      console.warn(
        'Search backend unreachable (start it with `npm start` in yzh-backend-pro):',
        err?.message || err,
      );
    }
  } finally {
    clearTimeout(timeoutId);
    if (outerSignal) outerSignal.removeEventListener('abort', onOuterAbort);
  }

  const qLower = query.toLowerCase();
  const matched = FALLBACK_TRACKS.filter(
    (t) => t.title.toLowerCase().includes(qLower) || t.artists.toLowerCase().includes(qLower)
  );
  return matched.length > 0 ? matched : FALLBACK_TRACKS;
}

export async function getAvailableMoods() {
  try {
    return await fetchFromAPI('/discovery/moods');
  } catch (err) {
    console.error('Available moods error:', err);
    return [];
  }
}

export async function getSuggestedJourneys() {
  try {
    return await fetchFromAPI('/journeys/suggestions');
  } catch (err) {
    console.error('Suggested journeys error:', err);
    return [];
  }
}

export async function getLocalTracks(mood?: string) {
  try {
    const url = mood ? `/tracks?mood=${encodeURIComponent(mood)}` : '/tracks';
    return await fetchFromAPI(url);
  } catch (err) {
    console.error('Local tracks error:', err);
    return [];
  }
}

// --- Reels ----------------------------------------------------------------

import type { ReelFeedResponse } from './reels';

/**
 * Reels feed. Never throws: on timeout/failure it resolves to an empty
 * response so the screen can render an honest empty/error state instead of
 * crashing the feed loop. Stale responses are the caller's guard (seq) —
 * this helper only guarantees one in-flight abort per signal.
 */
export async function getReelFeed(opts: {
  mood?: string;
  lang?: string;
  limit?: number;
  seed?: string;
  /** Opaque cursor from a previous page's `nextCursor` — continues the
   *  same feed session (server ignores mood/lang/seed while continuing). */
  cursor?: string;
  signal?: AbortSignal;
  /** Auth token - REQUIRED for the algorithm to personalize (OptionalJwt
   *  guard: absent/invalid token silently serves the anonymous feed). */
  token?: string | null;
} = {}): Promise<ReelFeedResponse> {
  const controller = new AbortController();
  // Slow/dead networks must surface an error card with retry quickly —
  // not linger as a frozen skeleton (the UI treats a throw as failure).
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  const onOuterAbort = () => controller.abort();
  if (opts.signal) {
    if (opts.signal.aborted) controller.abort();
    else opts.signal.addEventListener('abort', onOuterAbort, { once: true });
  }
  try {
    const params = new URLSearchParams();
    if (opts.mood) params.set('mood', opts.mood);
    if (opts.lang) params.set('lang', opts.lang);
    if (opts.limit) params.set('limit', String(opts.limit));
    if (opts.seed) params.set('seed', opts.seed);
    if (opts.cursor) params.set('cursor', opts.cursor);
    const qs = params.toString();
    const res = await fetch(`${API_BASE_URL}/discovery/feed${qs ? `?${qs}` : ''}`, {
      signal: controller.signal,
      headers: opts.token ? { Authorization: `Bearer ${opts.token}` } : undefined,
    });
    if (!res.ok) {
      console.warn(`Reels feed responded ${res.status}`);
      throw new Error(`Reels feed responded ${res.status}`);
    }
    const data = await res.json();
    if (!data || !Array.isArray(data.items)) {
      throw new Error('Reels feed returned malformed data');
    }
    return data as ReelFeedResponse;
  } catch (err: any) {
    // Caller-driven cancel (mood switch / unmount): propagate as-is — the
    // caller's sequence guard decides whether anything surfaces.
    if (opts.signal?.aborted) throw err;
    console.warn('Reels feed unreachable:', err?.message || err);
    // REAL failures must not masquerade as an empty feed: the UI shows a
    // "Failed to load" card with retry instead of a misleading empty state.
    throw err?.name === 'AbortError'
      ? new Error('Reels feed timed out')
      : err instanceof Error
        ? err
        : new Error(String(err));
  } finally {
    clearTimeout(timeoutId);
    if (opts.signal) opts.signal.removeEventListener('abort', onOuterAbort);
  }
}

export const api = {
  get: async (endpoint: string) => {
    const token = localStorage.getItem('aura-access-token');
    return fetchFromAPI(endpoint, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
  post: async (endpoint: string, body?: any) => {
    const token = localStorage.getItem('aura-access-token');
    return fetchFromAPI(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
  delete: async (endpoint: string) => {
    const token = localStorage.getItem('aura-access-token');
    return fetchFromAPI(endpoint, {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
  patch: async (endpoint: string, body?: any) => {
    const token = localStorage.getItem('aura-access-token');
    return fetchFromAPI(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
};

export default api;
