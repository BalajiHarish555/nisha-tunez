import React, { useState, useEffect, lazy, Suspense } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sidebar, BottomNav } from "./components/navigation/Sidebar";
import { MiniPlayer, FullPlayer } from "./components/player/Player";
import { usePlayerStore } from "./hooks/usePlayerStore";
import { useSettingsStore, MUSIC_LANGUAGES } from "./hooks/useSettingsStore";
import { useLibraryStore } from "./hooks/useLibraryStore";
import { useAuthStore } from "./hooks/useAuthStore";
import { Onboarding } from "./components/onboarding/Onboarding";
import { useNavStore } from "./hooks/useNavStore";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { searchYouTubeTracks, getTrendingTracks, API_BASE_URL } from "./utils/api";
import { toast } from "./hooks/useToastStore";
import { formatArtist } from "./utils/format";
import { ArtworkImage } from "./components/ui/ArtworkImage";
import { Toaster } from "./components/ui/Toaster";
import { useT } from "./i18n/useT";
import { useRoomStore } from "./hooks/useRoomStore";

// Route-based Code-Splitting with auto-retry on network/Vite reload errors
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<any>,
  name?: string
) {
  return lazy(async () => {
    const key = `lazy_retry_${name || 'module'}`;
    try {
      const mod = await factory();
      sessionStorage.removeItem(key);
      const Component =
        mod.default ||
        (name ? mod[name] : undefined) ||
        Object.values(mod).find((v: any) => typeof v === 'function' || (v && v.$typeof));
      return { default: Component as T };
    } catch (err: any) {
      console.warn(`[LazyLoader] Dynamic import failed for ${name || 'module'}, attempting retry...`, err);
      try {
        await new Promise((r) => setTimeout(r, 400));
        const retryMod = await factory();
        sessionStorage.removeItem(key);
        const Component =
          retryMod.default ||
          (name ? retryMod[name] : undefined) ||
          Object.values(retryMod).find((v: any) => typeof v === 'function' || (v && v.$typeof));
        return { default: Component as T };
      } catch (retryErr) {
        const alreadyRetried = sessionStorage.getItem(key);
        if (!alreadyRetried) {
          sessionStorage.setItem(key, 'true');
          window.location.reload();
          return new Promise(() => {});
        }
        throw retryErr;
      }
    }
  });
}

const Home = lazyWithRetry(() => import("./pages/Home"), "Home");
const SearchPage = lazyWithRetry(() => import("./pages/Search"), "SearchPage");
const LibraryPage = lazyWithRetry(() => import("./pages/Library"), "LibraryPage");
const SettingsPage = lazyWithRetry(() => import("./pages/Settings"), "SettingsPage");
const ProfilePage = lazyWithRetry(() => import("./pages/Profile"), "ProfilePage");
const PublicPage = lazyWithRetry(() => import("./pages/Public"), "PublicPage");
const ArtistPage = lazyWithRetry(() => import("./pages/Artist"), "ArtistPage");
const ReelsPage = lazyWithRetry(() => import("./pages/Reels"), "ReelsPage");
const RoomsPage = lazyWithRetry(() => import("./pages/rooms/RoomsPage"), "RoomsPage");
const RoomDetailPage = lazyWithRetry(() => import("./pages/rooms/RoomDetailPage"), "RoomDetailPage");

const DiscoverPage = () => {
  const t = useT();
  const [tracks, setTracks] = useState<any[]>([]);
  const [sourceLabel, setSourceLabel] = useState<string>('Trending Chartbusters');
  const [refreshing, setRefreshing] = useState(false);
  const { playSong } = usePlayerStore();
  const selectedLanguages = useSettingsStore((s) => s.selectedLanguages);

  const loadSeq = React.useRef(0);
  const chartLang = React.useRef<string>('tamil');
  const loadDiscover = async (reshuffle = false) => {
    const seq = loadSeq.current + 1;
    loadSeq.current = seq;
    setRefreshing(true);
    try {
      // Chart language follows the user's picks (first active, else Tamil).
      const activeLangs = MUSIC_LANGUAGES.filter((l) => selectedLanguages.includes(l.id));
      const activeLangObj = activeLangs.length > 0 ? activeLangs[0] : MUSIC_LANGUAGES[0];
      chartLang.current = activeLangObj.id;
      // Ranked Saavn charts (stable order). Manual refresh reshuffles the
      // same pool so the button visibly does something mid-cache-window.
      const data = await getTrendingTracks(30, { lang: activeLangObj.id, stable: !reshuffle });
      if (loadSeq.current !== seq) return;
      if (data && data.length > 0) {
        setTracks(data);
        setSourceLabel(`${activeLangObj.name} Charts`);
        return;
      }
      // Fallback: YouTube search when charts are unreachable.
      const langQuery = `top latest trending ${activeLangObj.name.toLowerCase()} hit songs 2024 2025`;
      const fallbackData = await searchYouTubeTracks(langQuery);
      if (loadSeq.current !== seq) return;
      setTracks(fallbackData || []);
      setSourceLabel(`${activeLangObj.name} Top Hits`);
    } finally {
      if (loadSeq.current === seq) setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDiscover();
  }, [selectedLanguages]);

  const toSong = (x: any) => ({
    id: x.id,
    title: x.title,
    artist: formatArtist(x.artists),
    album: 'Discover',
    albumArt: x.thumbnail,
    duration: typeof x.duration === 'number' ? x.duration : undefined,
    source: x.source || 'YouTube Music',
  });
  const songs = tracks.map(toSong);
  const fmtDur = (s?: number) => {
    if (!s || isNaN(s)) return '';
    const m = Math.floor(s / 60);
    return `${m}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
  };
  const top = songs[0];
  const ranked = songs.slice(1, 10);
  const rest = songs.slice(10);

  return (
    <div className="px-4 py-6 md:px-8 md:py-10 max-w-7xl mx-auto space-y-8">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs font-bold text-secondary uppercase tracking-widest">{t('discover_charts_kicker')}</p>
          <h1 className="text-2xl md:text-4xl font-bold">{sourceLabel}</h1>
          <p className="text-secondary">
            {t('discover_charts_sub')}
          </p>
        </div>
        <button
          onClick={() => loadDiscover(true)}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-zinc-200 hover:bg-white/10 transition-all disabled:opacity-50"
        >
          <span className={refreshing ? 'animate-spin inline-block' : 'inline-block'}>⟳</span>
          {refreshing ? t('discover_refreshing') : t('discover_refresh')}
        </button>
      </div>

      {songs.length === 0 && (
        <div className="text-center py-16 text-secondary">
          {refreshing ? t('discover_loading') : t('discover_empty')}
        </div>
      )}

      {/* #1 spotlight */}
      {top && (
        <div className="relative overflow-hidden rounded-3xl border border-border bg-surface/80 p-5 md:p-8 flex flex-col md:flex-row items-center gap-4 md:gap-6 shadow-xl">
          <span className="absolute -top-2 left-3 text-[4rem] md:text-[7rem] leading-none font-black text-white/10 select-none">#1</span>
          <ArtworkImage src={top.albumArt} alt={top.title} className="w-28 h-28 md:w-52 md:h-52 rounded-2xl object-cover shadow-2xl relative flex-shrink-0" iconSize="w-10 h-10" />
          <div className="flex-1 min-w-0 text-center md:text-left relative">
            <p className="text-[10px] md:text-xs font-bold text-primary uppercase tracking-widest">{t('discover_top_song')}</p>
            <h2 className="text-lg md:text-4xl font-bold truncate mt-1">{top.title}</h2>
            <p className="text-secondary text-sm md:text-base mt-1 truncate">{top.artist}</p>
            <button
              onClick={() => playSong(top, songs, true)}
              className="mt-3 md:mt-4 px-6 md:px-8 py-2.5 md:py-3 bg-primary text-black rounded-full text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              {t('discover_play_track')}
            </button>
          </div>
        </div>
      )}

      {/* Ranked Top 2–10 */}
      {ranked.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xl font-bold">{t('discover_top_10')}</h3>
          <ol className="divide-y divide-white/5 rounded-2xl border border-border bg-surface/50 overflow-hidden">
            {ranked.map((song, i) => (
              <li key={song.id}>
                <button
                  onClick={() => playSong(song, songs, true)}
                  className="w-full flex items-center gap-4 p-3 hover:bg-white/5 transition-colors text-left"
                >
                  <span className="w-8 text-center text-2xl font-black text-white/25">{i + 2}</span>
                  <ArtworkImage src={song.albumArt} alt={song.title} className="w-12 h-12 rounded-xl" iconSize="w-5 h-5" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold truncate">{song.title}</span>
                    <span className="block text-xs text-secondary truncate">{song.artist}</span>
                  </span>
                  {song.duration ? <span className="text-xs text-secondary font-mono">{fmtDur(song.duration)}</span> : null}
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* The rest of the chart */}
      {rest.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-xl font-bold">{t('discover_more_hits')}</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {rest.map((song, i) => (
              <button
                key={song.id}
                onClick={() => playSong(song, songs, true)}
                className="p-3 bg-surface/70 border border-border/80 rounded-2xl text-left hover:bg-surface transition-all group"
              >
                <div className="relative">
                  <ArtworkImage src={song.albumArt} alt={song.title} className="w-full aspect-square rounded-xl object-cover" iconSize="w-8 h-8" />
                  <span className="absolute bottom-2 left-2 text-lg font-black text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">#{i + 11}</span>
                </div>
                <p className="font-semibold text-xs truncate mt-2">{song.title}</p>
                <p className="text-[11px] text-secondary truncate">{song.artist}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

const LibraryHome = () => <LibraryPage />;
const LikedSongsPage = () => <LibraryPage initialTab="Songs" likedLocked />;

const PAGES: Record<string, React.ComponentType> = {
  home: Home,
  discover: DiscoverPage,
  reels: ReelsPage,
  library: LibraryHome,
  search: SearchPage,
  profile: ProfilePage,
  liked: LikedSongsPage,
  settings: SettingsPage,
  public: PublicPage,
  artist: ArtistPage,
  rooms: RoomsPage,
  'rooms/:roomId': RoomDetailPage,
};

export default function App() {
  const t = useT();
  const activePage = useNavStore((s) => s.page);
  const setPage = useNavStore((s) => s.go);
  const activeRoomId = useRoomStore((s) => s.activeRoomId);
  const [isPlayerExpanded, setIsPlayerExpanded] = useState(false);
  useKeyboardShortcuts(); // Space / arrow media keys — see hook for guards
  const accent = useSettingsStore((s) => s.accent);
  const glow = useSettingsStore((s) => s.glow);
  const lyricSize = useSettingsStore((s) => s.lyricSize);
  const lang = useSettingsStore((s) => s.lang);
  const isOnboarded = useSettingsStore((s) => s.isOnboarded);

  useEffect(() => {
    if (activePage === 'rooms' && activeRoomId) {
      useNavStore.setState((state) => ({ ...state, page: 'rooms' }));
    }
  }, [activeRoomId, activePage]);

  // Update notifier: the SPA never reloads itself (that would kill
  // playback), so when the backend reports a newer deploy than the one
  // this tab booted with, toast once and let the user refresh when ready.
  useEffect(() => {
    let cancelled = false;
    const checkVersion = async () => {
      try {
        const r = await fetch(`${API_BASE_URL}/health`);
        if (!r.ok || cancelled) return;
        const data = await r.json().catch(() => null);
        const v = typeof data?.version === 'string' && data.version !== 'dev' ? data.version : '';
        if (!v) return;
        let seen: string | null = null;
        try {
          seen = localStorage.getItem('aura-app-version');
        } catch {
          // ignore
        }
        if (!seen) {
          try {
            localStorage.setItem('aura-app-version', v);
          } catch {
            // ignore
          }
          return;
        }
        if (seen !== v && !cancelled) {
          try {
            localStorage.setItem('aura-app-version', v);
          } catch {
            // ignore
          }
          toast(t('app_update_available'));
        }
      } catch {
        // Offline or backend asleep — try again next interval.
      }
    };
    checkVersion();
    const timer = setInterval(checkVersion, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (useAuthStore.getState().token) {
      useLibraryStore.getState().pullLibrary().catch(() => undefined);
    }
    try {
      const shared = new URLSearchParams(window.location.search).get('share');
      if (shared) useNavStore.getState().openShare(shared);
    } catch {
      // Non-browser URL
    }
  }, []);

  // Network status: a discreet toast when connectivity drops (or returns)
  // so a stalled feed/artwork never looks like a silent app freeze.
  useEffect(() => {
    const goOffline = () => toast(t('net_offline'));
    const goOnline = () => toast(t('net_online'));
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) goOffline();
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, [t]);

  // NOTE: media keyboard shortcuts (Space / arrows) live in
  // useKeyboardShortcuts — a second inline keydown handler here used to
  // double-fire them (Space toggled twice = a no-op). Keep it single-sourced.

  useEffect(() => {
    const d = document.documentElement;
    d.dataset.accent = accent;
    if (glow) delete d.dataset.glow;
    else d.dataset.glow = "off";
    d.dataset.lyricSize = lyricSize;
    d.lang = lang === "ta" ? "ta" : "en";
  }, [accent, glow, lyricSize, lang]);

  const pageKey = activePage === 'rooms' && activeRoomId ? `rooms/${activeRoomId}` : activePage;
  const Page = activePage === 'rooms' && activeRoomId ? RoomDetailPage : PAGES[activePage] || Home;
  const pageProps = activePage === 'rooms' && activeRoomId ? { roomId: activeRoomId } : {};

  return (
    <div className="flex h-screen supports-[height:100dvh]:h-dvh w-full bg-base text-primary font-sans overflow-hidden relative">
      <Sidebar activePage={activePage} setPage={setPage} />

      {/* Flex column: scrollable content on top, bottom stack (mini player
          + nav) as a shrink-0 sibling so it never overlaps scrolled content.
          No padding hack needed — the scroll area naturally ends above the
          stack on every screen size and safe-area inset. */}
      <div className="flex-1 flex flex-col relative overflow-hidden min-w-0">
        <main className="flex-1 overflow-y-auto overscroll-contain pb-96 md:pb-80">
          <Suspense fallback={
            <div className="flex items-center justify-center h-full text-zinc-400">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          }>
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
                className="min-h-full"
              >
                <Page key={pageKey} {...pageProps} />
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>

        {/* Bottom stack: docks below the scroll area, never overlaps it */}
        <div className="shrink-0 z-50 md:pl-0">
          <MiniPlayer onExpand={() => setIsPlayerExpanded(true)} />
          <BottomNav activePage={activePage} setPage={setPage} />
        </div>
      </div>

      <Toaster />
      {!isOnboarded && <Onboarding />}

        <AnimatePresence>
          {isPlayerExpanded && (
            <FullPlayer onClose={() => setIsPlayerExpanded(false)} />
          )}
        </AnimatePresence>
    </div>
  );
}

