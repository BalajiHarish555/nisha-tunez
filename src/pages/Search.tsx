import React, { useState, useEffect, useRef } from 'react';
import { Search as SearchIcon, Play, Loader2, Music, X, Mic } from 'lucide-react';
import { searchYouTubeTracks, getLocalTracks, prefetchSearch, API_BASE_URL } from '../utils/api';
import { usePlayerStore, Song } from '../hooks/usePlayerStore';
import { useAuthStore } from '../hooks/useAuthStore';
import { useNavStore } from '../hooks/useNavStore';
import { toast } from '../hooks/useToastStore';
import { useT } from '../i18n/useT';
import { formatArtist } from '../utils/format';
import { ArtworkImage } from '../components/ui/ArtworkImage';
import { DownloadButton } from '../components/ui/DownloadButton';
import { motion } from 'framer-motion';

const SEARCH_HISTORY_KEY = 'aura-search-history';
const SEARCH_HISTORY_LIMIT = 8;
const SEARCH_CACHE_KEY = 'aura-search-cache';
const SEARCH_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

// Search intent -> taste signal. Throttled so a burst of identical submits
// (voice retries, double-Enter) doesn't spam the profile endpoint.
let lastIntentPush = { term: '', at: 0 };
function pushSearchIntent(term: string) {
  try {
    const cleaned = term.trim();
    if (!cleaned) return;
    const now = Date.now();
    if (lastIntentPush.term === cleaned.toLowerCase() && now - lastIntentPush.at < 10000) return;
    const { token, authFetch } = useAuthStore.getState();
    if (!token) return;
    lastIntentPush = { term: cleaned.toLowerCase(), at: now };
    authFetch('/profiles/me/searches', {
      method: 'POST',
      body: JSON.stringify({ queries: [cleaned] }),
    }).catch(() => undefined);
  } catch {
    // analytics never breaks search
  }
}

interface SearchCacheEntry {
  at: number;
  results: Song[];
}

function readSearchCache(query: string): Song[] | null {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(SEARCH_CACHE_KEY) : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, SearchCacheEntry>;
    const entry = parsed[query.toLowerCase()];
    if (!entry) return null;
    if (Date.now() - entry.at > SEARCH_CACHE_TTL) return null;
    return entry.results;
  } catch {
    return null;
  }
}

function writeSearchCache(query: string, results: Song[]) {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(SEARCH_CACHE_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : {};
    const key = query.toLowerCase();
    const next: Record<string, SearchCacheEntry> = {};
    // Keep only the 20 most recent entries to avoid unbounded growth.
    const entries = Object.entries(parsed) as [string, SearchCacheEntry][];
    entries.sort((a, b) => b[1].at - a[1].at);
    for (const [k, v] of entries.slice(0, 19)) next[k] = v;
    next[key] = { at: Date.now(), results };
    localStorage.setItem(SEARCH_CACHE_KEY, JSON.stringify(next));
  } catch {
    // ignore persistence failures
  }
}

function loadSearchHistory(): string[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(SEARCH_HISTORY_KEY) : null;
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export const SearchPage = () => {
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [results, setResults] = useState<Song[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [slowHint, setSlowHint] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'youtube' | 'local'>('all');
  const [isSpotifyConnected, setIsSpotifyConnected] = useState(false);
  const [spotifyPlaylists, setSpotifyPlaylists] = useState<any[]>([]);
  const [podcasts, setPodcasts] = useState<any[]>([]);
  const t = useT();

  useEffect(() => {
    const token = useAuthStore.getState().token;
    if (!token) return;
    fetch(`${API_BASE_URL}/integrations/spotify/status`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then(async (d) => {
        if (d?.connected) {
          setIsSpotifyConnected(true);
          const plRes = await fetch(`${API_BASE_URL}/integrations/spotify/playlists`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (plRes.ok) {
            const plData = await plRes.json();
            if (Array.isArray(plData?.playlists) && plData.playlists.length > 0) {
              setSpotifyPlaylists(plData.playlists.map((p: any) => ({
                id: p.id,
                title: p.name,
                tracks: p.trackCount || 0,
                owner: p.owner || 'Spotify User',
              })));
            }
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleConnectSpotify = async () => {
    const token = useAuthStore.getState().token;
    if (!token) {
      toast('Please log in first to connect Spotify');
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/integrations/spotify/connect`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.url) {
          window.location.href = data.url;
          return;
        }
      }
      const plRes = await fetch(`${API_BASE_URL}/integrations/spotify/playlists`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (plRes.ok) {
        const plData = await plRes.json();
        if (Array.isArray(plData?.playlists)) {
          setSpotifyPlaylists(plData.playlists.map((p: any) => ({
            id: p.id,
            title: p.name,
            tracks: p.trackCount || 0,
            owner: p.owner || 'Spotify User',
          })));
          setIsSpotifyConnected(true);
        }
      }
    } catch {
      toast('Failed to connect to Spotify');
    }
  };

  useEffect(() => {
    fetch(`${API_BASE_URL}/podcasts/trending`)
      .then((r) => r.json())
      .then((d) => { if (d?.results) setPodcasts(d.results); })
      .catch(() => {});
  }, []);
  const [history, setHistory] = useState<string[]>(loadSearchHistory);
  const [listening, setListening] = useState(false);
  const recogRef = useRef<any>(null);
  // Latest-search tracking: a newer keystroke aborts the in-flight request
  // and stale completions are dropped, so slow earlier queries can never
  // overwrite fresh results (or hide the new spinner).
  const searchRef = useRef<{ seq: number; ctrl: AbortController | null }>({ seq: 0, ctrl: null });
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      try {
        searchRef.current.ctrl?.abort();
      } catch {
        // ignore
      }
    };
  }, []);
  const playSong = usePlayerStore((s) => s.playSong);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);

  const SpeechRec =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  const toggleVoice = () => {
    if (!SpeechRec) return;
    if (listening) {
      try {
        recogRef.current?.stop();
      } catch {
        // already stopped
      }
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'ta-IN';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (e: any) => {
        const text = Array.from(e.results || [])
          .map((r: any) => r?.[0]?.transcript || '')
          .join(' ')
          .trim();
        if (text) setQuery(text);
        const last = e.results?.[e.results.length - 1];
        if (last?.isFinal && text) {
          setIsFocused(false);
          setSuggestions([]);
          handleSearch(text);
        }
      };
      rec.onend = () => {
        setListening(false);
        recogRef.current = null;
      };
      rec.onerror = () => {
        setListening(false);
        recogRef.current = null;
      };
      recogRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  useEffect(() => {
    return () => {
      try {
        recogRef.current?.stop();
      } catch {
        // ignore teardown errors
      }
    };
  }, []);

  // Warm the session cache from recent searches so repeat queries —
  // the most common kind — resolve instantly without any network.
  useEffect(() => {
    const warm = history.slice(0, 3);
    if (warm.length === 0) return;
    const timers = warm.map((term, i) => setTimeout(() => prefetchSearch(term), 400 * (i + 1)));
    return () => {
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rememberSearch = (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setHistory((prev) => {
      const next = [cleaned, ...prev.filter((s) => s.toLowerCase() !== cleaned.toLowerCase())].slice(
        0,
        SEARCH_HISTORY_LIMIT,
      );
      try {
        localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore persistence failures
      }
      return next;
    });
  };

  const handleSearch = async (searchTerm: string) => {
    if (!searchTerm.trim()) return;
    const seq = searchRef.current.seq + 1;
    searchRef.current.seq = seq;
    try {
      searchRef.current.ctrl?.abort();
    } catch {
      // ignore
    }
    const ctrl = new AbortController();
    searchRef.current.ctrl = ctrl;
    const startedAt = Date.now();
    setLoading(true);
    setSlowHint(false);
    setIsFocused(false);
    setSuggestions([]);
    rememberSearch(searchTerm);
    pushSearchIntent(searchTerm);
    // Instant results from cache (survives across sessions)
    const cached = readSearchCache(searchTerm);
    if (cached) {
      setResults(cached);
      setLoading(false);
    }
    try {
      const ytData = await searchYouTubeTracks(searchTerm, ctrl.signal);
      if (!mountedRef.current || searchRef.current.seq !== seq) return;
      if ((!ytData || ytData.length === 0) && Date.now() - startedAt > 12000) {
        setSlowHint(true);
      }
      const ytMapped: Song[] = (ytData || [])
        .filter((item: any) => item && typeof item.id === 'string' && item.id.length > 0)
        .map((item: any) => ({
          id: item.id,
          title: item.title,
          artist: formatArtist(item.artists || 'YouTube Artist'),
          album: 'YouTube Music',
          albumArt: item.thumbnail || '',
          color: '#27272a',
          source: 'YouTube Music',
        }));

      const localData = await getLocalTracks();
      const localMapped: Song[] = (localData || [])
        .filter((t: any) => t.title?.toLowerCase().includes(searchTerm.toLowerCase()))
        .map((t: any) => ({
          id: t.id,
          title: t.title,
          artist: formatArtist(t.artists?.[0]?.artist?.name || 'Local Artist'),
          album: t.album?.title || 'Single',
          albumArt: t.artworkUrl || '',
          color: '#3f3f46',
          source: 'Local Catalog',
        }));

      if (!mountedRef.current || searchRef.current.seq !== seq) return;
      const combined = [...ytMapped, ...localMapped];
      setResults(combined);
      writeSearchCache(searchTerm, combined);
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      if (mountedRef.current && searchRef.current.seq === seq) setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim().length >= 2) {
        handleSearch(query);
        const autoSuggestions = [
          `${query} official`,
          `${query} live`,
          `${query} remix`,
          `${query} acoustic`,
          `${query} cover`
        ];
        setSuggestions(autoSuggestions);
      } else {
        setSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const filteredResults = results.filter((item) => {
    if (activeTab === 'youtube') return item.source === 'YouTube Music';
    if (activeTab === 'local') return item.source === 'Local Catalog';
    return true;
  });

  return (
    <div className="px-4 py-6 md:px-8 md:py-10 max-w-7xl mx-auto space-y-8 relative overflow-hidden">
      {/* Atmospheric Radial Wash */}
      <div
        className="absolute top-0 left-1/4 w-[70vw] max-w-4xl h-80 pointer-events-none z-0 opacity-30 blur-[130px]"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(59, 130, 246, 0.18) 0%, rgba(147, 51, 234, 0.12) 50%, transparent 80%)',
        }}
      />
      <header className="space-y-1">
        <h1 className="text-2xl md:text-4xl font-bold tracking-tight">{t('search_title')}</h1>
        <p className="text-secondary text-base">{t('search_subtitle')}</p>
      </header>

      {/* Search Input Bar & Autocomplete Dropdown */}
      <div className="relative max-w-2xl z-50">
        <div className="relative">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary pointer-events-none" />
          <input
            type="text"
            value={query}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setTimeout(() => setIsFocused(false), 200)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setIsFocused(false);
                setSuggestions([]);
                handleSearch(query);
              }
            }}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search_placeholder')}
            className="w-full bg-surface/90 backdrop-blur-xl border border-border rounded-2xl pl-12 pr-24 py-4 text-primary placeholder:text-secondary focus:outline-none focus:border-white/20 focus:ring-2 focus:ring-primary/50 focus:shadow-[0_0_20px_rgba(255,255,255,0.15)] transition-all shadow-lg"
          />
          {SpeechRec && (
            <button
              onClick={toggleVoice}
              title={listening ? t('search_listening') : t('search_tap_to_speak')}
              aria-label={listening ? t('search_listening') : t('search_tap_to_speak')}
              className={`absolute right-4 top-1/2 -translate-y-1/2 p-1 transition-colors ${
                listening ? 'text-red-400 animate-pulse' : 'text-secondary hover:text-primary'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          )}
          {query && (
            <button
              onClick={() => { setQuery(''); setSuggestions([]); setIsFocused(false); setResults([]); setSlowHint(false); }}
              aria-label={t('search_clear')}
              className={`absolute top-1/2 -translate-y-1/2 p-1 text-secondary hover:text-primary transition-colors ${SpeechRec ? 'right-12' : 'right-4'}`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {loading && (
            <span className="absolute right-20 top-1/2 -translate-y-1/2 flex items-center justify-center">
              <Loader2 className="w-5 h-5 text-primary animate-spin" />
            </span>
          )}
        </div>

          {/* Recent searches (when input is empty and focused) */}
          {isFocused && !query.trim() && history.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 w-full bg-[#18181b] border border-zinc-700/80 rounded-2xl shadow-2xl z-50 overflow-hidden">
              <div className="flex items-center justify-between px-5 pt-3 pb-1">
                <span className="text-[11px] font-bold tracking-widest text-zinc-500 uppercase">
                  {t('search_recent')}
                </span>
                <button
                  onClick={() => {
                    setHistory([]);
                    try {
                      localStorage.removeItem(SEARCH_HISTORY_KEY);
                    } catch {
                      // ignore
                    }
                  }}
                  className="text-[11px] text-zinc-500 hover:text-zinc-200 transition-colors"
                >
                  {t('search_clear')}
                </button>
              </div>
              <div className="divide-y divide-zinc-800" role="listbox" aria-label="Recent searches">
                {history.map((term) => (
                  <div
                    key={term}
                    role="option"
                    tabIndex={0}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setQuery(term);
                      setIsFocused(false);
                      handleSearch(term);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setQuery(term);
                        setIsFocused(false);
                        handleSearch(term);
                      }
                    }}
                    className="px-5 py-3 text-sm text-zinc-200 hover:bg-zinc-800 hover:text-white cursor-pointer transition-colors flex items-center gap-3 font-medium bg-[#18181b]"
                  >
                    <SearchIcon className="w-4 h-4 text-zinc-500" />
                    <span className="truncate">{term}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Solid Dark Autocomplete Dropdown (z-50) */}
          {isFocused && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-2 w-full bg-[#18181b] border border-zinc-700/80 rounded-2xl shadow-2xl z-50 overflow-hidden">
            <div className="divide-y divide-zinc-800" role="listbox" aria-label="Search suggestions">
              {suggestions.map((suggestion, index) => (
                <div
                  key={index}
                  role="option"
                  tabIndex={0}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuery(suggestion);
                    setIsFocused(false);
                    setSuggestions([]);
                    handleSearch(suggestion);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setQuery(suggestion);
                      setIsFocused(false);
                      setSuggestions([]);
                      handleSearch(suggestion);
                    }
                  }}
                  className="px-5 py-3.5 text-sm text-zinc-200 hover:bg-zinc-800 hover:text-white cursor-pointer transition-colors flex items-center gap-3 font-medium bg-[#18181b]"
                >
                  <SearchIcon className="w-4 h-4 text-zinc-500" />
                  <span>{suggestion}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-3">
        <div className="flex-1 flex gap-2 overflow-x-auto pb-1">
          {(['all', 'youtube', 'local'] as const).map((tab) => {
            const count =
              tab === 'all'
                ? results.length
                : tab === 'youtube'
                  ? results.filter((i) => i.source === 'YouTube Music').length
                  : results.filter((i) => i.source === 'Local Catalog').length;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all shrink-0 flex items-center gap-2 ${
                  activeTab === tab
                    ? 'bg-primary text-black shadow font-bold'
                    : 'bg-surface/80 border border-border/50 text-secondary hover:bg-surface hover:text-primary'
                }`}
              >
                <span>
                  {tab === 'all' ? t('search_all_results') : tab === 'youtube' ? t('search_youtube_tab') : t('search_local_tab')}
                </span>
                <span
                  className={`text-xs px-1.5 py-0.5 rounded-full ${
                    activeTab === tab ? 'bg-black/20 text-black' : 'bg-white/10 text-secondary'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search Results */}
      <div className="space-y-6">



        {slowHint && filteredResults.length === 0 && !loading && (
          <div className="p-4 bg-surface/70 border border-border/80 rounded-2xl flex items-center justify-between gap-4">
            <p className="text-sm text-secondary">{t('search_slow_hint')}</p>
            <button
              onClick={() => handleSearch(query)}
              className="px-4 py-2 bg-white text-black rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity flex-shrink-0"
            >
              {t('search_retry')}
            </button>
          </div>
        )}
        {loading && filteredResults.length === 0 && (
          <div className="flex justify-center py-16" aria-label="Loading results">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        )}
        {filteredResults.length === 0 && !loading && (
          <div className="text-center py-16 text-secondary space-y-2">
            <Music className="w-12 h-12 mx-auto text-secondary/40" />
            <p>{query ? t('search_no_results') : t('search_empty_hint')}</p>
          </div>
        )}

        {loading && filteredResults.length > 0 && (
          <div className="flex justify-center py-2" aria-label="Refreshing results">
            <Loader2 className="w-5 h-5 text-primary animate-spin" />
          </div>
        )}

        {/* Top Result Section */}
        {filteredResults.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-secondary">Top Result</h3>
            <motion.div
              key={`top-${filteredResults[0].id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
              className="mb-8"
            >
              <div className="relative bg-surface/90 backdrop-blur-lg rounded-3xl p-6 pr-8 border border-border shadow-xl overflow-hidden">
                {/* Subtle warm glow behind Top Result */}
                <div
                  className="absolute -right-20 -bottom-20 w-72 h-72 rounded-full pointer-events-none opacity-25 blur-3xl"
                  style={{
                    background: 'radial-gradient(circle, rgba(245, 158, 11, 0.4) 0%, rgba(99, 102, 241, 0.2) 60%, transparent 80%)',
                  }}
                />
                <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
                  <ArtworkImage
                    src={filteredResults[0].albumArt}
                    alt={filteredResults[0].title}
                    className="w-24 h-24 rounded-2xl shadow-xl"
                    iconSize="w-8 h-8"
                  />
                  <div className="flex-1 space-y-2 text-center md:text-left">
                    <h2 className="text-2xl font-bold text-primary tracking-tight">{filteredResults[0].title}</h2>
                    <button
                      onClick={() => useNavStore.getState().openArtist(filteredResults[0].artist)}
                      className="text-base text-secondary/90 font-medium hover:text-primary hover:underline transition-colors"
                    >
                      {formatArtist(filteredResults[0].artist)}
                    </button>
                    <div className="flex items-center justify-center md:justify-start gap-3 text-xs">
                      <span className="px-3 py-1 bg-primary/20 rounded-full text-primary font-medium">
                        {filteredResults[0].source}
                      </span>
                    </div>
                  </div>
                  <div className="flex-shrink-0 pr-2 flex items-center gap-2">
                    <DownloadButton song={filteredResults[0]} />
                    <button
                      onClick={() => {
                        const isCurrent = currentSong?.id === filteredResults[0].id;
                        if (isCurrent) {
                          togglePlay();
                        } else {
                          playSong(filteredResults[0], filteredResults.slice(1), true);
                        }
                      }}
                      className="w-14 h-14 rounded-full bg-primary text-black flex items-center justify-center hover:scale-105 transition-transform shadow-xl"
                    >
                      {currentSong?.id === filteredResults[0].id && isPlaying ? (
                        <div className="flex items-end gap-0.5 h-4">
                          <span className="w-1 h-3 bg-black rounded-full animate-pulse" />
                          <span className="w-1 h-4 bg-black rounded-full animate-pulse delay-75" />
                          <span className="w-1 h-2.5 bg-black rounded-full animate-pulse delay-150" />
                        </div>
                      ) : (
                        <Play className="w-7 h-7 fill-current ml-0.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* More Results Section with Padding & Scroll Clearance */}
        {filteredResults.length > 1 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-secondary mb-3">{t('search_more_results')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredResults.slice(1).map((song) => {
                const isCurrent = currentSong?.id === song.id;
                return (
                  <motion.div
                    key={song.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.15 }}
                    className={`p-3 pr-4 md:pr-5 bg-surface/70 border border-border/80 rounded-2xl flex items-center justify-between gap-3 hover:bg-surface transition-all group shadow-sm hover:shadow-lg ${
                      isCurrent ? 'ring-2 ring-primary/80 bg-surface' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 overflow-hidden flex-1">
                      <ArtworkImage
                        src={song.albumArt}
                        alt={song.title}
                        className="w-12 h-12 rounded-xl shrink-0"
                        iconSize="w-5 h-5"
                      />
                      <div
                        className="overflow-hidden space-y-0.5 min-w-0 flex-1 pr-3"
                        style={{
                          maskImage: 'linear-gradient(to right, #000 85%, transparent 100%)',
                          WebkitMaskImage: 'linear-gradient(to right, #000 85%, transparent 100%)',
                        }}
                      >
                        <h3 className="font-bold text-primary truncate text-sm">{song.title}</h3>
                        <button
                          onClick={() => useNavStore.getState().openArtist(song.artist)}
                          className="block max-w-full text-left text-secondary text-xs truncate hover:text-primary hover:underline transition-colors"
                        >
                          {formatArtist(song.artist)}
                        </button>
                        <span className="inline-block text-[10px] px-2 py-0.5 rounded bg-white/10 text-secondary">
                          {song.source}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0 pl-1">
                      <DownloadButton song={song} />
                      <button
                        onClick={() => {
                          if (isCurrent) {
                            togglePlay();
                          } else {
                            const songIndex = filteredResults.indexOf(song);
                            const newQueue = [
                              song,
                              ...filteredResults.slice(0, songIndex),
                              ...filteredResults.slice(songIndex + 1)
                            ];
                            playSong(song, newQueue, true);
                          }
                        }}
                        className="w-9 h-9 rounded-full bg-primary text-black flex items-center justify-center hover:scale-105 transition-transform flex-shrink-0 shadow"
                      >
                        {isCurrent && isPlaying ? (
                          <div className="flex items-end gap-0.5 h-3">
                            <span className="w-0.5 h-2 bg-black rounded-full animate-pulse" />
                            <span className="w-0.5 h-3 bg-black rounded-full animate-pulse delay-75" />
                            <span className="w-0.5 h-2.5 bg-black rounded-full animate-pulse delay-150" />
                          </div>
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchPage;
