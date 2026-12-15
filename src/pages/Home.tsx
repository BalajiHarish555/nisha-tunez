import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Play, Sparkles, ChevronRight, Loader2, RefreshCw, Music2, Zap, Cloud, Flame, Moon, Smile, Compass, Radio, Sun, User, Heart } from 'lucide-react';
import { useLibraryStore } from '../hooks/useLibraryStore';
import { MOODS } from '../data/music';
import { TAMIL_STARTER_PACK } from '../data/starterPack';
import { getDaypart, getDaypartId } from '../data/dayparts';
import { usePlayerStore, Song } from '../hooks/usePlayerStore';
import { useNavStore } from '../hooks/useNavStore';
import { useSettingsStore } from '../hooks/useSettingsStore';
import { useAuthStore } from '../hooks/useAuthStore';
import { useT } from '../i18n/useT';
import { searchYouTubeTracks, getSuggestedJourneys } from '../utils/api';
import { formatArtist, formatCompactArtist, parseCompactArtist, cleanSongTitle } from '../utils/format';
import { ArtworkImage } from '../components/ui/ArtworkImage';
import { cn } from '../utils/cn';

// ─── Theme palettes (Echo Light vs Yazh Dark) ─────────────────────────────
const THEMES = {
  light: {
    bg: '#FAF8FE',
    surface: '#EEEDF6',
    heading: '#4E5E8B',
    title: '#30323B',
    secondary: '#595E72',
    chipText: '#5D5F68',
  },
  dark: {
    bg: '#08090C',
    surface: '#111318',
    heading: '#F5F5F5',
    title: '#F5F5F5',
    secondary: '#9297A3',
    chipText: '#D1D5DB',
  },
};

const E = THEMES.dark;

function getGreetingKey(at = new Date()): 'greet_morning' | 'greet_afternoon' | 'greet_evening' | 'greet_night' {
  const h = at.getHours();
  if (h >= 5 && h < 12) return 'greet_morning';
  if (h >= 12 && h < 17) return 'greet_afternoon';
  if (h >= 17 && h < 19) return 'greet_evening';
  return 'greet_night';
}

const TAMIL_SUFFIXES = ['tamil songs', 'tamil melody songs', 'tamil hits'];

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface CuratedMomentDef {
  id: string;
  titleKey: 'moment_morning_title' | 'moment_afternoon_title' | 'moment_evening_title' | 'moment_night_title';
  subKey: 'moment_morning_sub' | 'moment_afternoon_sub' | 'moment_evening_sub' | 'moment_night_sub';
  tagsKey: 'daypart_tags_morning' | 'daypart_tags_afternoon' | 'daypart_tags_evening' | 'daypart_tags_night';
  image: string;
  query: string;
  gradient: string;
  glow: string;
}

function getCuratedMoment(date = new Date()): CuratedMomentDef {
  const d = getDaypart(date.getHours());
  return {
    id: d.id,
    titleKey: d.titleKey,
    subKey: d.subKey,
    tagsKey: d.tagsKey,
    image: d.image,
    query: d.queries[0],
    gradient: d.gradient,
    glow: d.glow,
  };
}

// Reusable Echo-style section header row
function SectionHeader({
  kicker,
  title,
  onMore,
}: {
  kicker?: string;
  title: string;
  onMore?: () => void;
}) {
  return (
    <div className="px-4 mb-3">
      {kicker && (
        <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: E.secondary }}>
          {kicker}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xl font-bold leading-tight" style={{ color: E.heading }}>
          {title}
        </h3>
        {onMore && (
          <button
            onClick={onMore}
            className="flex items-center gap-0.5 text-sm font-semibold flex-shrink-0"
            style={{ color: E.heading }}
          >
            More <ChevronRight className="w-4 h-4" />
          </button>
        )}
        </div>
      </div>
  );
}

// Echo-style square artwork card for carousels
function ArtCard({
  song,
  queue,
  size = 160,
}: {
  song: Song;
  queue: Song[];
  size?: number;
}) {
  const playSong = usePlayerStore((s) => s.playSong);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const isCurrent = currentSong?.id === song.id;

  return (
    <button
      onClick={() => (isCurrent ? togglePlay() : playSong(song, queue, true))}
      className={cn(
        "flex-shrink-0 text-left group p-3 rounded-2xl transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl border border-white/[0.08] bg-surface/40 hover:bg-surface/80",
        isCurrent ? "bg-white/10 border border-white/35 shadow-[0_0_15px_rgba(255,180,0,0.2)]" : ""
      )}
      style={{ width: size, minWidth: size }}
    >
      <div className="relative aspect-square w-full rounded-2xl overflow-hidden shadow-md">
        <ArtworkImage
          src={song.albumArt}
          alt={song.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          iconSize="w-8 h-8"
        />
        <span
          className={cn(
            'absolute inset-0 flex items-center justify-center transition-opacity bg-black/40',
            isCurrent && isPlaying
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
          )}
        >
          {isCurrent && isPlaying ? (
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-5 bg-primary animate-pulse rounded-full" />
              <span className="w-1.5 h-7 bg-primary animate-pulse delay-75 rounded-full" />
              <span className="w-1.5 h-4 bg-primary animate-pulse delay-150 rounded-full" />
            </div>
          ) : (
            <Play className="w-8 h-8 text-white fill-current drop-shadow" />
          )}
        </span>
        {isCurrent && (
          <div className="absolute bottom-2 left-2 flex items-center gap-1.5 bg-black/75 backdrop-blur-[8px] px-3 py-1 rounded-full shadow border border-white/15">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] font-bold text-white uppercase tracking-wider">Playing</span>
          </div>
        )}
      </div>
      <div className="mt-2.5 overflow-hidden">
        <p
          title={song.title}
          className="text-sm font-semibold leading-tight truncate"
          style={{ color: E.title }}
        >
          {cleanSongTitle(song.title)}
        </p>
      </div>
      <div className="mt-1 h-[1.5rem] flex items-center gap-1 overflow-hidden">
        {(() => {
          const comp = parseCompactArtist(song.artist);
          return (
            <>
              <div
                title={formatArtist(song.artist)}
                className="text-[10px] font-medium leading-tight whitespace-nowrap overflow-hidden min-w-0 flex-1"
                style={{
                  color: E.secondary,
                  maskImage: 'linear-gradient(to right, #000 78%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to right, #000 78%, transparent 100%)',
                }}
              >
                <span>{comp.text}</span>
              </div>
              {comp.badge && (
                <span className="flex-shrink-0 px-1.5 py-0.5 rounded-full bg-[rgba(255,255,255,0.1)] ml-1.5 text-[9px] font-bold text-zinc-300">
                  {comp.badge}
                </span>
              )}
            </>
          );
        })()}
      </div>
    </button>
  );
}

function getMoodIcon(id: string) {
  switch (id) {
    case 'energy': return Zap;
    case 'dreamy': return Sparkles;
    case 'focus': return Compass;
    case 'chill': return Cloud;
    case 'romantic': return Flame;
    case 'dark': return Moon;
    case 'nostalgic': return Radio;
    case 'peaceful': return Sun;
    default: return Music2;
  }
}

export const Home = () => {
  const theme = useSettingsStore((s) => (s as any).theme || 'dark');
  const E = THEMES[theme === 'light' ? 'light' : 'dark'];
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [suggestedTracks, setSuggestedTracks] = useState<Song[]>([]);
  const [journeys, setJourneys] = useState<any[]>([]);
  const [journeysLoading, setJourneysLoading] = useState(true);
  const [loadingTracks, setLoadingTracks] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [starterLoading, setStarterLoading] = useState(false);
  const t = useT();
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const displayName = useSettingsStore((s) => s.displayName);
  const authName = useAuthStore((s) => s.user?.username);
  const [now, setNow] = useState(() => new Date());
  const greetingKey = getGreetingKey(now);
  const [moment, setMoment] = useState(getCuratedMoment);
  const momentPlays = useRef(0);
  const moodClicks = useRef<Record<string, number>>({});
  const playSong = usePlayerStore((s) => s.playSong);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const token = useAuthStore((s) => s.token);

  const [forYou, setForYou] = useState<Song[]>([]);
  const deduplicatedForYou = React.useMemo(() => {
    const recentIds = new Set(recentlyPlayed.map((s) => s.id));
    const fresh = forYou.filter((s) => !recentIds.has(s.id));
    return fresh.length >= 4 ? fresh : forYou;
  }, [forYou, recentlyPlayed]);
  const [forYouPersonalized, setForYouPersonalized] = useState(false);
  const [forYouLoading, setForYouLoading] = useState(true);
  const [forYouError, setForYouError] = useState(false);
  const forYouSeq = useRef(0);

  const mapToSongs = (data: any[], album: string): Song[] =>
    (data || [])
      .filter((item: any) => item && typeof item.id === 'string' && typeof item.title === 'string')
      .map((item: any) => ({
        id: item.id,
        title: item.title,
        artist: formatArtist(item.artists || 'YouTube Artist'),
        album,
        albumArt: item.thumbnail || '',
        color: '#27272a',
        source: 'YouTube Music',
      }));

  const loadForYou = async () => {
    const seq = ++forYouSeq.current;
    setForYouLoading(true);
    setForYouError(false);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const seed = Math.random().toString(36).slice(2, 10);
      const res = await useAuthStore
        .getState()
        .authFetch(`/discovery/for-you?limit=12&seed=${encodeURIComponent(seed)}`, {
          signal: ctrl.signal,
        });
      if (seq !== forYouSeq.current) return;
      if (!res.ok) throw new Error(`for-you HTTP ${res.status}`);
      const data = await res.json();
      if (seq !== forYouSeq.current) return;
      const items: any[] = Array.isArray(data?.items) ? data.items : [];
      const songs: Song[] = items
        .filter(
          (i: any) =>
            i &&
            typeof i.id === 'string' &&
            typeof i.title === 'string' &&
            (i.availability === 'playable' || i.availability === 'preview_only'),
        )
        .map((i: any) => ({
          id: i.id,
          title: i.title,
          artist: formatArtist(i.artist || 'Unknown Artist'),
          album: 'For You',
          albumArt: i.albumArt || '',
          duration: typeof i.duration === 'number' ? i.duration : undefined,
          color: '#27272a',
          source: i.source || 'For You',
          language: typeof i.language === 'string' ? i.language : undefined,
          era: typeof i.era === 'string' ? i.era : undefined,
          reason:
            Array.isArray(i.reasons) && typeof i.reasons[0] === 'string' ? i.reasons[0] : undefined,
        }));
      setForYou(songs);
      setForYouPersonalized(!!data?.personalized);
      setForYouError(false);
    } catch {
      if (seq === forYouSeq.current) setForYouError(true);
    } finally {
      clearTimeout(timer);
      if (seq === forYouSeq.current) setForYouLoading(false);
    }
  };

  useEffect(() => {
    loadForYou();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(
    () => () => {
      forYouSeq.current += 1;
    },
    [],
  );

  const playMoment = async () => {
    try {
      momentPlays.current += 1;
      const slotQueries = getDaypart(new Date().getHours()).queries;
      const variants = [
        slotQueries[momentPlays.current % slotQueries.length],
        `${slotQueries[(momentPlays.current + 1) % slotQueries.length]} hits`,
        moment.query,
      ];
      const data = await searchYouTubeTracks(variants[momentPlays.current % variants.length]);
      const songs = shuffleInPlace(mapToSongs(data, `${t(moment.titleKey)} Vibes`)).slice(0, 9);
      if (songs.length > 0) playSong(songs[0], songs, true);
    } catch (e) {
      console.error('Error starting curated moment:', e);
    }
  };

  const playStarterPack = async () => {
    if (starterLoading) return;
    setStarterLoading(true);
    try {
      const settled: { pick: (typeof TAMIL_STARTER_PACK)[number]; data: any[] }[] = [];
      for (let i = 0; i < TAMIL_STARTER_PACK.length; i += 4) {
        const wave = TAMIL_STARTER_PACK.slice(i, i + 4);
        const resolved = await Promise.all(
          wave.map((p) =>
            searchYouTubeTracks(`${p.title} ${p.artist} tamil song`).then(
              (data) => ({ pick: p, data: (data || []) as any[] }),
              () => ({ pick: p, data: [] as any[] }),
            ),
          ),
        );
        settled.push(...resolved);
      }
      const songs: Song[] = [];
      const seen = new Set<string>();
      for (const { pick, data } of settled) {
        const top = data[0];
        if (!top?.id || !top?.title || seen.has(top.id)) continue;
        seen.add(top.id);
        songs.push({
          id: top.id,
          title: top.title,
          artist: formatArtist(top.artists || pick.artist),
          album: pick.movie,
          albumArt: top.thumbnail || '',
          color: '#27272a',
          source: 'YouTube Music',
        });
      }
      if (songs.length > 0) playSong(songs[0], songs, true);
    } catch (e) {
      console.error('Error starting starter pack:', e);
    } finally {
      setStarterLoading(false);
    }
  };

  useEffect(() => {
    const tick = setInterval(() => {
      const at = new Date();
      setNow(at);
      setMoment((m) => (getDaypartId(at.getHours()) === m.id ? m : getCuratedMoment(at)));
    }, 30000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    getSuggestedJourneys()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setJourneys(data);
        setJourneysLoading(false);
      })
      .catch(() => setJourneysLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moodSeq = useRef(0);
  const handleSelectMood = async (moodId: string) => {
    const seq = moodSeq.current + 1;
    moodSeq.current = seq;
    setSelectedMood(moodId);
    setLoadingTracks(true);
    try {
      const data = await searchYouTubeTracks(`${moodId} tamil songs`);
      if (moodSeq.current !== seq) return;
      let songs = mapToSongs(data, `${moodId.toUpperCase()} Hits`);
      if (songs.length === 0) {
        songs = [
          { id: `fb_1_${moodId}`, title: 'Alaipayuthey Kanna', artist: 'A.R. Rahman, Hariharan', album: 'Alaipayuthey', albumArt: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300', color: '#27272a', source: 'Nisha Tunez Hi-Fi' },
          { id: `fb_2_${moodId}`, title: 'Munbe Vaa', artist: 'A.R. Rahman, Naresh Iyer', album: 'Sillunu Oru Kaadhal', albumArt: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300', color: '#27272a', source: 'Nisha Tunez Hi-Fi' },
          { id: `fb_3_${moodId}`, title: 'En Roja Neeye', artist: 'A.R. Rahman', album: 'Kandukondain Kandukondain', albumArt: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300', color: '#27272a', source: 'Nisha Tunez Hi-Fi' },
          { id: `fb_4_${moodId}`, title: 'Rowdy Baby', artist: 'Dhanush, Dhee', album: 'Maari 2', albumArt: 'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=300', color: '#27272a', source: 'Nisha Tunez Hi-Fi' },
        ];
      }
      setSuggestedTracks(songs);
      if (songs.length > 0) {
        playSong(songs[0], songs, true);
      }
    } catch (e) {
      console.error('Error fetching mood tracks:', e);
      const fallbackSongs = [
        { id: 'fb_1', title: 'Alaipayuthey Kanna', artist: 'A.R. Rahman, Hariharan', album: 'Alaipayuthey', albumArt: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300', color: '#27272a', source: 'Nisha Tunez Hi-Fi' },
        { id: 'fb_2', title: 'Munbe Vaa', artist: 'A.R. Rahman, Naresh Iyer', album: 'Sillunu Oru Kaadhal', albumArt: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300', color: '#27272a', source: 'Nisha Tunez Hi-Fi' },
      ];
      setSuggestedTracks(fallbackSongs);
      playSong(fallbackSongs[0], fallbackSongs, true);
    } finally {
      if (moodSeq.current === seq) setLoadingTracks(false);
    }
  };

  const refreshHome = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const jobs: Promise<unknown>[] = [loadForYou()];
      if (selectedMood) jobs.push(handleSelectMood(selectedMood));
      await Promise.allSettled(jobs);
    } finally {
      setRefreshing(false);
    }
  };

  const rawName = displayName || authName || 'Harish';
  const formattedName = rawName.charAt(0).toUpperCase() + rawName.slice(1);

  return (
    <div className="min-h-screen pb-[64rem] relative overflow-hidden" style={{ backgroundColor: E.bg, color: E.title }}>
      {/* Ambient Cinema Theatre Glow */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[90vw] max-w-5xl h-96 pointer-events-none z-0 opacity-40 blur-[120px]"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(245, 158, 11, 0.2) 0%, rgba(99, 102, 241, 0.15) 50%, transparent 80%)',
        }}
      />

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 pt-6 pb-2">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: E.secondary }}>
            {t(greetingKey)}{formattedName ? `, ${formattedName}` : ''}
          </p>
          <h1 className="text-2xl font-bold" style={{ color: E.title }}>
            {t('nav_home')}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={refreshHome}
            disabled={refreshing}
            aria-label={t('home_foryou_refresh')}
            className="p-2 rounded-full bg-surface hover:bg-white/10 text-secondary hover:text-primary transition-colors flex items-center gap-1.5 text-xs border border-border/40 shadow-sm cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
            <span className="hidden sm:inline">{t('home_foryou_refresh')}</span>
          </button>
        </div>
      </div>

      {/* ── Quick Category Filter Pills (Echo Music signature) ── */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 my-5">
        {['All', 'Tamil Hits', 'Melodies', 'Devotional', '90s Classics', 'Workout'].map((cat, idx) => (
          <button
            key={cat}
            onClick={() => {
              if (cat === 'All') {
                setSelectedMood(null);
                loadForYou();
              } else {
                handleSelectMood(cat);
              }
            }}
            className={cn(
              "px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all shadow-md cursor-pointer",
              selectedMood === cat ? "bg-primary text-black font-bold shadow-[0_0_15px_var(--accent,#1db954)]" : "bg-surface hover:bg-white/10 text-zinc-300 border border-white/10"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* ── For You rail ── */}
      {(forYouLoading || forYouError || deduplicatedForYou.length > 0 || token) && (
        <div className="mt-5">
          <SectionHeader
            kicker={
              forYouError
                ? t('home_foryou_error')
                : forYouPersonalized
                  ? t('home_foryou_sub')
                  : t('home_foryou_empty')
            }
            title={t('home_foryou_title')}
            onMore={deduplicatedForYou.length > 0 ? () => playSong(deduplicatedForYou[0], deduplicatedForYou, true) : undefined}
          />
          {forYouError ? (
            <div className="mx-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-3" style={{ backgroundColor: E.surface }}>
              <p className="text-sm" style={{ color: E.secondary }}>{t('home_foryou_error')}</p>
              <button
                onClick={loadForYou}
                className="px-4 py-1.5 rounded-full text-xs font-bold"
                style={{ backgroundColor: E.heading, color: '#fff' }}
              >
                {t('search_retry')}
              </button>
            </div>
          ) : deduplicatedForYou.length > 0 ? (
            <div className="flex gap-5 overflow-x-auto no-scrollbar px-4 relative">
              {deduplicatedForYou.map((song) => (
                <ArtCard key={`fy-${song.id}`} song={song} queue={deduplicatedForYou} size={160} />
              ))}
              <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-[#08090C] to-transparent pointer-events-none" />
            </div>
          ) : forYouLoading ? (
            <div className="flex gap-5 overflow-hidden px-4">
              {Array.from({ length: 5 }, (_, i) => (
                <div
                  key={`fyskel-${i}`}
                  className="rounded-2xl flex-shrink-0 animate-pulse"
                  style={{ width: 160, height: 160, backgroundColor: E.surface }}
                />
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* ── Jump back in ── */}
      {recentlyPlayed.length > 0 && (
        <div className="mt-5">
          <SectionHeader title={t('home_jump_back_in')} />
          <div className="flex gap-5 overflow-x-auto no-scrollbar px-4 relative">
            {recentlyPlayed.slice(0, 8).map((track) => (
              <ArtCard key={`rec-${track.id}`} song={track} queue={recentlyPlayed} size={160} />
            ))}
            <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-[#08090C] to-transparent pointer-events-none" />
          </div>
        </div>
      )}

      {/* ── Cinematic Hero Banner ── */}
      <div className="mx-4 mt-2 mb-6 relative rounded-3xl overflow-hidden shadow-[0_25px_60px_rgba(0,0,0,0.85)] border border-white/15 group cursor-pointer" style={{ height: 260 }} onClick={playStarterPack}>
        <div className="absolute inset-0 bg-cover bg-center filter brightness-95 transition-transform duration-700 group-hover:scale-105" style={{ backgroundImage: `url(${moment.image})` }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-8 space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-primary/25 border border-primary/50 text-primary text-[10px] font-bold tracking-widest uppercase w-max backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5" /> 🌙 FEATURED JOURNEY
          </span>
          <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight">{moment.titleKey ? t(moment.titleKey) : 'Night Drive Through Chennai Rain'}</h2>
          <p className="text-xs md:text-sm text-zinc-300 max-w-lg line-clamp-2 leading-relaxed">A smooth transition from urban energy to midnight peace. Curated Tamil Hi-Fi lossless selection tailored for your daypart.</p>
          <div className="pt-2 flex items-center gap-3">
            <button
              onClick={(e) => { e.stopPropagation(); playStarterPack(); }}
              disabled={starterLoading}
              className="px-7 py-3 bg-primary text-black font-extrabold rounded-full text-sm shadow-[0_0_25px_var(--accent,#1db954)] hover:scale-105 active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
            >
              {starterLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
              <span>Start Journey</span>
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); if (recentlyPlayed.length > 0) toggleLike(recentlyPlayed[0].id); }}
              className="p-3 bg-white/10 hover:bg-white/25 border border-white/20 rounded-full text-white backdrop-blur-md transition-transform hover:scale-105 cursor-pointer shadow-lg"
              title="Save Journey"
            >
              <Heart className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>



      {/* ── Mood & Genres grid ── */}
      <div className="mt-5">
        <SectionHeader
          kicker="MOOD & GENRE"
          title="Mood and Genres"
          onMore={() => {}}
        />
        <div className="px-4 grid grid-cols-2 gap-2">
          {MOODS.map((mood) => {
            const active = selectedMood === mood.id;
            const IconComponent = getMoodIcon(mood.id);
            return (
              <button
                key={`grid-${mood.id}`}
                onClick={() => handleSelectMood(mood.id)}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold text-left transition-all shadow-md group hover:brightness-110 hover:ring-2 hover:ring-primary/40 hover:shadow-[0_0_20px_color-mix(in_srgb,var(--accent,#1db954)_35%,transparent)]",
                  active ? "scale-[1.02] ring-2 ring-white/50" : "hover:opacity-95"
                )}
                style={{
                  backgroundColor: active ? 'var(--accent, #1db954)' : E.surface,
                  backgroundImage: active ? undefined : 'linear-gradient(to bottom right, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02))',
                  color: active ? 'var(--accent-ink, #000)' : E.chipText,
                  boxShadow: active ? `0 0 20px color-mix(in srgb, var(--accent, #1db954) 60%, transparent)` : 'none',
                  border: active ? `1px solid rgba(255,255,255,0.6)` : `1px solid rgba(255,255,255,0.08)`,
                }}
              >
                <IconComponent className={cn("w-4 h-4 flex-shrink-0 transition-transform group-hover:scale-110", active ? "text-current" : "opacity-75")} style={{ color: active ? 'var(--accent-ink, #000)' : E.heading }} />
                <span className="truncate">{mood.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Suggested tracks for selected mood ── */}
      {selectedMood && (
        <div className="mt-5">
          <SectionHeader
            kicker={selectedMood.toUpperCase()}
            title={`${selectedMood.toUpperCase()} ${t('home_recommendations')}`}
          />
          {loadingTracks && suggestedTracks.length === 0 ? (
            <div className="px-4 space-y-2">
              {Array.from({ length: 3 }, (_, i) => (
                <div
                  key={`tskel-${i}`}
                  className="flex items-center gap-3 px-3 py-3 rounded-2xl animate-pulse"
                  style={{ backgroundColor: E.surface }}
                >
                  <div className="w-12 h-12 rounded-xl flex-shrink-0" style={{ backgroundColor: E.bg }} />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 rounded w-2/3" style={{ backgroundColor: E.bg }} />
                    <div className="h-3 rounded w-1/2" style={{ backgroundColor: E.bg }} />
                  </div>
                </div>
              ))}
            </div>
          ) : suggestedTracks.length > 0 ? (
            <div className="px-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {suggestedTracks.map((song) => {
                const isCurrent = currentSong?.id === song.id;
                return (
                  <div
                    key={song.id}
                    className="flex items-center gap-3 p-3 rounded-2xl transition-all group relative overflow-hidden shadow-lg border border-white/5"
                    style={{
                      backgroundColor: isCurrent ? E.heading + '33' : E.surface,
                      outline: isCurrent ? `2px solid ${E.heading}77` : 'none',
                    }}
                  >
                    <div className="relative w-14 h-14 flex-shrink-0 overflow-hidden rounded-xl">
                      <ArtworkImage
                        src={song.albumArt}
                        alt={song.title}
                        className="w-full h-full rounded-xl object-cover shadow-md group-hover:scale-105 transition-transform duration-300"
                      />
                      <button
                        onClick={() => (isCurrent ? togglePlay() : playSong(song, suggestedTracks, true))}
                        aria-label={isCurrent && isPlaying ? 'Pause' : 'Play'}
                        className="absolute inset-0 bg-black/40 rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        {isCurrent && isPlaying ? (
                          <span className="w-3.5 h-3.5 rounded-sm bg-white" />
                        ) : (
                          <Play className="w-5 h-5 fill-current text-white ml-0.5" />
                        )}
                      </button>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-sm leading-tight truncate" style={{ color: E.title }}>
                        {cleanSongTitle(song.title)}
                      </h4>
                      <button
                        onClick={() => useNavStore.getState().openArtist(song.artist)}
                        className="text-xs leading-tight truncate mt-1 hover:underline block max-w-full text-left"
                        style={{ color: E.secondary }}
                      >
                        {formatArtist(song.artist)}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      )}

      {/* ── Journeys ── */}
      <div className="mt-5">
        <SectionHeader title={t('home_journeys_title')} />
        {journeysLoading ? (
          <div className="px-4 space-y-3">
            {Array.from({ length: 2 }, (_, i) => (
              <div
                key={`jskel-${i}`}
                className="rounded-2xl p-4 space-y-3 animate-pulse"
                style={{ backgroundColor: E.surface }}
              >
                <div className="h-5 rounded w-1/3" style={{ backgroundColor: E.bg }} />
                <div className="h-3.5 rounded w-2/3" style={{ backgroundColor: E.bg }} />
                <div className="flex gap-2">
                  <div className="h-6 w-16 rounded-lg" style={{ backgroundColor: E.bg }} />
                  <div className="h-6 w-16 rounded-lg" style={{ backgroundColor: E.bg }} />
                </div>
              </div>
            ))}
          </div>
        ) : journeys.length === 0 ? (
          <p className="px-4 text-sm py-4 text-center" style={{ color: E.secondary }}>
            {t('home_journeys_empty')}
          </p>
        ) : (
          <div className="px-4 space-y-3">
            {journeys.map((j, idx) => (
              <div
                key={idx}
                className="rounded-2xl p-6 shadow-xl border border-white/10 backdrop-blur-md hover:border-primary/50 hover:shadow-2xl transition-all duration-300 group"
                style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h4 className="text-base font-bold leading-snug tracking-tight" style={{ color: E.heading }}>
                      {j.name}
                    </h4>
                    <p className="text-sm leading-relaxed mt-1.5" style={{ color: E.secondary }}>
                      {j.description}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (j.stages?.length > 0) handleSelectMood(j.stages[0].mood || 'chill');
                    }}
                    className="flex-shrink-0 px-5 py-2.5 rounded-full text-xs font-extrabold shadow-xl transition-all duration-300 hover:scale-105 active:scale-95"
                    style={{
                      backgroundColor: 'var(--accent, #1db954)',
                      color: 'var(--accent-ink, #000)',
                      boxShadow: '0 0 25px color-mix(in srgb, var(--accent, #1db954) 70%, transparent)',
                    }}
                  >
                    {t('home_journey_play')}
                  </button>
                </div>
                {j.stages?.length > 0 && (
                  <div className="relative flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-white/10">
                    {j.stages.map((stage: any, sIdx: number) => (
                      <React.Fragment key={sIdx}>
                        {sIdx > 0 && <span className="text-primary font-bold text-xs">→</span>}
                        <div
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs shadow-sm backdrop-blur-md transition-all",
                            sIdx === 0 ? "border-2 border-primary bg-primary/25 shadow-[0_0_20px_var(--accent,#1db954)] font-bold text-white" : "border border-white/25 bg-[#16181d]/90 text-zinc-100 shadow-md"
                          )}
                        >
                          <span className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-extrabold" style={{ backgroundColor: 'var(--accent, #1db954)', color: 'var(--accent-ink, #000)' }}>
                            {sIdx + 1}
                          </span>
                           <span className="font-semibold" style={{ color: E.heading }}>
                             {((stage.name || '').split('•')[0].split('(')[0].replace(/\d+m/gi, '')).trim()}
                           </span>
                           <span className="text-[11px]" style={{ color: E.secondary }}>
                             • {stage.durationMinutes} min
                           </span>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* bottom breathing room for player bar */}
      <div className="h-40" />
    </div>
  );
};
