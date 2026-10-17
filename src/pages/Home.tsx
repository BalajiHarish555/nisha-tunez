import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Play, Sparkles, Compass, Music, Loader2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { MOODS } from '../data/music';
import { TAMIL_STARTER_PACK } from '../data/starterPack';
import { getDaypart, getDaypartId } from '../data/dayparts';
import { usePlayerStore, Song } from '../hooks/usePlayerStore';
import { useNavStore } from '../hooks/useNavStore';
import { useSettingsStore } from '../hooks/useSettingsStore';
import { useAuthStore } from '../hooks/useAuthStore';
import { useT } from '../i18n/useT';
import { searchYouTubeTracks, getSuggestedJourneys } from '../utils/api';
import { formatArtist } from '../utils/format';
import { ArtworkImage } from '../components/ui/ArtworkImage';
import { cn } from '../utils/cn';

function getGreetingKey(at = new Date()): 'greet_morning' | 'greet_afternoon' | 'greet_evening' | 'greet_night' {
  const h = at.getHours();
  if (h >= 5 && h < 12) return 'greet_morning';
  if (h >= 12 && h < 17) return 'greet_afternoon';
  if (h >= 17 && h < 19) return 'greet_evening';
  return 'greet_night';
}

// Rotated per click so repeat visits surface different result sets
// (and dodge the backend's 10-min search cache).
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

export const Home = () => {
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [suggestedTracks, setSuggestedTracks] = useState<Song[]>([]);
  const [journeys, setJourneys] = useState<any[]>([]);
  const [loadingTracks, setLoadingTracks] = useState(false);
  const t = useT();
  const displayName = useSettingsStore((s) => s.displayName);
  const favoriteMoods = useSettingsStore((s) => s.favoriteMoods);
  const authName = useAuthStore((s) => s.user?.username);
  // Derived from the ticking clock (not mount-once state) so the greeting
  // rolls into night even with the app left open for hours.
  const [now, setNow] = useState(() => new Date());
  const greetingKey = getGreetingKey(now);
  const [moment, setMoment] = useState(getCuratedMoment);
  const [momentLoading, setMomentLoading] = useState(false);
  const [starterLoading, setStarterLoading] = useState(false);
  const momentPlays = useRef(0);
  const moodClicks = useRef<Record<string, number>>({});
  const playSong = usePlayerStore((s) => s.playSong);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const token = useAuthStore((s) => s.token);

  // For You: the taste engine's home-feed row. Charts-first for brand-new /
  // anonymous users, personalised once plays/likes/follows/searches exist.
  const [forYou, setForYou] = useState<Song[]>([]);
  const [forYouPersonalized, setForYouPersonalized] = useState(false);
  const [forYouLoading, setForYouLoading] = useState(true);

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

  useEffect(() => {
    let cancelled = false;
    const seed = Math.random().toString(36).slice(2, 10);
    setForYouLoading(true);
    useAuthStore
      .getState()
      .authFetch(`/discovery/for-you?limit=12&seed=${encodeURIComponent(seed)}`)
      .then(async (res) => {
        if (cancelled || !res.ok) return;
        const data = await res.json();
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
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setForYouLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Re-fetch on sign-in so the row upgrades from charts to personalised.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const playMoment = async () => {
    setMomentLoading(true);
    try {
      // Rotate the daypart's queries on every tap (backend caches exact
      // queries, so a fixed string replays the same songs) and shuffle the
      // results — same treatment mood picks already get.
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
    } finally {
      setMomentLoading(false);
    }
  };

  const playStarterPack = async () => {
    if (starterLoading) return;
    setStarterLoading(true);
    try {
      // Resolve each pick through backend search (fresh IDs every time —
      // never hardcode video IDs, they rot). Parallel; backend caches.
      const settled = await Promise.all(
        TAMIL_STARTER_PACK.map((p) =>
          searchYouTubeTracks(`${p.title} ${p.artist} tamil song`).then(
            (data) => ({ pick: p, data: (data || []) as any[] }),
            () => ({ pick: p, data: [] as any[] }),
          ),
        ),
      );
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
    // Living banner: tick the clock every 30s and swap the daypart the
    // minute the clock crosses a slot boundary. Playback is never touched.
    const tick = setInterval(() => {
      const at = new Date();
      setNow(at);
      setMoment((m) => (getDaypartId(at.getHours()) === m.id ? m : getCuratedMoment(at)));
    }, 30000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    getSuggestedJourneys().then((data) => {
      if (Array.isArray(data) && data.length > 0) {
        setJourneys(data);
      }
    });

    // Start on the user's favorite vibe when onboarding picked one.
    const favs = useSettingsStore.getState().favoriteMoods;
    handleSelectMood(favs.length > 0 ? favs[0] : 'chill');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moodSeq = useRef(0);
  const handleSelectMood = async (moodId: string) => {
    const seq = moodSeq.current + 1;
    moodSeq.current = seq;
    setSelectedMood(moodId);
    setLoadingTracks(true);
    try {
      const clicks = (moodClicks.current[moodId] || 0) + 1;
      moodClicks.current[moodId] = clicks;
      const suffix = TAMIL_SUFFIXES[clicks % TAMIL_SUFFIXES.length];
      const data = await searchYouTubeTracks(`${moodId} ${suffix}`);
      if (moodSeq.current !== seq) return;
      setSuggestedTracks(shuffleInPlace(mapToSongs(data, `${moodId.toUpperCase()} Vibes`)).slice(0, 9));
    } catch (e) {
      console.error('Error fetching mood tracks:', e);
    } finally {
      if (moodSeq.current === seq) setLoadingTracks(false);
    }
  };

  return (
    <div className="px-4 py-6 md:px-8 md:py-10 max-w-7xl mx-auto space-y-10 md:space-y-14">
      {/* Header */}
      <header className="space-y-1.5">
        <motion.h1 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="text-2xl md:text-4xl font-bold tracking-tight leading-tight"
        >
          {t(greetingKey)}{(displayName || authName) ? `, ${displayName || authName}` : ''}
        </motion.h1>
        <motion.p 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="text-secondary text-sm md:text-lg"
        >
          {t('home_subtitle')}
        </motion.p>
      </header>

      {/* Mood Selection */}
      <section className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {MOODS.map((mood, idx) => (
            <motion.div
              key={mood.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + idx * 0.05 }}
              onClick={() => handleSelectMood(mood.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectMood(mood.id); } }}
              role="button"
              tabIndex={0}
              aria-pressed={selectedMood === mood.id}
              aria-label={mood.label}
              className={cn(
                "mood-card relative h-24 md:h-32 rounded-2xl overflow-hidden cursor-pointer transition-all duration-500 group border shadow-md focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none",
                selectedMood === mood.id
                  ? "border-primary ring-2 ring-primary scale-105 shadow-xl shadow-primary/25 brightness-110"
                  : "border-border hover:scale-[1.02]"
              )}
            >
              <ArtworkImage
                src={mood.image}
                alt={mood.label}
                className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity"
              />
              <div 
                className="absolute inset-0" 
                style={{ background: `linear-gradient(to top, ${mood.color}66, transparent 60%)` }} 
              />
              <div className="absolute bottom-3 left-3 z-10">
                <span className="text-sm md:text-lg font-semibold text-primary drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">{mood.label}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Starter pack for fresh installs */}
      {recentlyPlayed.length === 0 && (
        <section>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative overflow-hidden rounded-2xl border border-border p-5 md:p-7 bg-gradient-to-br from-white/10 to-transparent"
          >
            <h3 className="text-lg md:text-2xl font-bold">{t('home_starter_title')}</h3>
            <p className="text-secondary text-sm mt-1">{t('home_starter_sub')}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {TAMIL_STARTER_PACK.slice(0, 6).map((p) => (
                <span
                  key={p.title}
                  className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-zinc-300"
                >
                  {p.title}
                </span>
              ))}
              <span className="px-3 py-1 text-xs text-secondary">
                +{TAMIL_STARTER_PACK.length - 6} {t('home_starter_more')}
              </span>
            </div>
            <button
              onClick={playStarterPack}
              disabled={starterLoading}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-black font-semibold text-sm hover:scale-105 transition-transform disabled:opacity-60"
            >
              {starterLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              {starterLoading ? t('home_starter_loading') : t('home_starter_play')}
            </button>
          </motion.div>
        </section>
      )}

      {/* For You: personalised taste feed (falls back to charts) */}
      {(forYou.length > 0 || (token && !forYouLoading)) && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-lg md:text-2xl font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 md:w-5 md:h-5 text-primary flex-shrink-0" />
                {t('home_foryou_title')}
              </h3>
              <p className="text-xs text-secondary mt-0.5 truncate">
                {forYou.length > 0
                  ? forYouPersonalized
                    ? t('home_foryou_sub')
                    : t('home_foryou_empty')
                  : '\u00A0'}
              </p>
            </div>
            {forYou.length > 0 && (
              <button
                onClick={() => playSong(forYou[0], forYou, true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-white hover:bg-white/15 transition-colors flex-shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> {t('home_foryou_play_all')}
              </button>
            )}
          </div>
          {forYou.length > 0 ? (
            <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
              {forYou.map((song) => (
                <button
                  key={`home-foryou-${song.id}`}
                  onClick={() => playSong(song, forYou, true)}
                  className="group w-28 md:w-32 flex-shrink-0 text-left"
                >
                  <div className="relative">
                    <ArtworkImage
                      src={song.albumArt}
                      alt={song.title}
                      className="w-28 h-28 md:w-32 md:h-32 rounded-2xl"
                      iconSize="w-8 h-8"
                    />
                    <span className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity flex items-center justify-center">
                      <Play className="w-8 h-8 text-white fill-current" />
                    </span>
                  </div>
                  <p className="jump-card-title card-title mt-2 text-sm font-medium">
                    {song.title}
                  </p>
                  <span className="block max-w-full text-left text-xs text-secondary truncate">
                    {formatArtist(song.artist)}
                  </span>
                  {song.reason && (
                    <span className="block max-w-full text-left text-[10px] font-semibold text-primary/90 truncate">
                      {song.reason}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            forYouLoading && (
              <div className="flex gap-3 overflow-hidden -mx-4 px-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <div
                    key={`foryou-skel-${i}`}
                    className="w-28 h-28 md:w-32 md:h-32 rounded-2xl bg-white/5 border border-white/5 animate-pulse flex-shrink-0"
                  />
                ))}
              </div>
            )
          )}
        </section>
      )}

      {/* Jump back in: recent listens */}
      {recentlyPlayed.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-lg md:text-2xl font-bold">{t('home_jump_back_in')}</h3>
          <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar -mx-4 px-4">
            {recentlyPlayed.slice(0, 8).map((t) => (
              <button
                key={`home-recent-${t.id}`}
                onClick={() => playSong(t, recentlyPlayed, true)}
                className="group w-28 md:w-32 flex-shrink-0 text-left"
              >
                <div className="relative">
                  <ArtworkImage
                    src={t.albumArt}
                    alt={t.title}
                    className="w-28 h-28 md:w-32 md:h-32 rounded-2xl"
                    iconSize="w-8 h-8"
                  />
                  <span className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity flex items-center justify-center">
                    <Play className="w-8 h-8 text-white fill-current" />
                  </span>
                </div>
                <p className="jump-card-title card-title mt-2 text-sm font-medium">{t.title}</p>
                <span className="block max-w-full text-left text-xs text-secondary truncate">
                  {formatArtist(t.artist)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Hero Section: living daypart banner */}
      <section
        className="relative min-h-[260px] md:min-h-[380px] rounded-3xl overflow-hidden group border border-border shadow-2xl"
        style={{ boxShadow: `0 0 80px -20px ${moment.glow}` }}
      >
        <ArtworkImage
          key={moment.id}
          src={moment.image}
          alt={t(moment.titleKey)}
          srcSetWidths={[600, 1200, 1600]}
          sizes="(max-width: 768px) 100vw, 1200px"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
        />
        <div className="absolute inset-0" style={{ background: moment.gradient }} />

        <div className="relative h-full flex flex-col justify-end p-5 md:p-12 max-w-2xl space-y-3 z-10">
          <div className="flex items-center gap-2 text-primary/90 text-[10px] md:text-xs font-bold uppercase tracking-widest">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 md:w-3.5 md:h-3.5 text-primary" />
              {t('home_curated_moment')}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 font-mono normal-case tracking-normal">
              {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <h2 className="text-2xl md:text-5xl font-bold leading-tight">{t(moment.titleKey)}</h2>
          <p className="text-secondary text-sm md:text-lg max-w-md font-medium leading-snug">
            {t(moment.subKey)}
          </p>
          <p className="text-[10px] md:text-xs font-semibold uppercase tracking-[0.2em] text-primary/80">
            {t(moment.tagsKey)}
          </p>
          <Button
            size="lg"
            className="w-fit gap-2 shadow-xl mt-1"
            onClick={playMoment}
            disabled={momentLoading}
          >
            {momentLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
            {t('home_start_journey')}
          </Button>
        </div>
      </section>

      {/* Suggested Tracks for Selected Mood */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg md:text-2xl font-bold">
            {selectedMood ? `${selectedMood.toUpperCase()} ${t('home_recommendations')}` : t('home_suggested_tracks')}
          </h3>
          {loadingTracks && <Loader2 className="w-5 h-5 text-primary animate-spin" />}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {suggestedTracks.map((song) => {
            const isCurrent = currentSong?.id === song.id;
            return (
              <div
                key={song.id}
                className={`px-3 py-3 bg-surface/70 border border-border/80 rounded-2xl flex items-center gap-3 hover:bg-surface transition-all group ${
                  isCurrent ? 'ring-2 ring-primary/80 bg-surface' : ''
                }`}
              >
                <ArtworkImage
                  src={song.albumArt}
                  alt={song.title}
                  className="w-12 h-12 rounded-xl flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-primary truncate text-sm leading-tight">{song.title}</h4>
                  <button
                    onClick={() => useNavStore.getState().openArtist(song.artist)}
                    className="block max-w-full text-left text-secondary text-xs truncate hover:text-primary hover:underline transition-colors leading-tight mt-0.5"
                  >
                    {formatArtist(song.artist)}
                  </button>
                </div>

                <button
                  onClick={() => {
                    if (isCurrent) {
                      togglePlay();
                    } else {
                      playSong(song, suggestedTracks, true);
                    }
                  }}
                  aria-label={isCurrent && isPlaying ? 'Pause' : 'Play'}
                  className="w-10 h-10 rounded-full bg-primary text-black flex items-center justify-center hover:scale-105 transition-transform flex-shrink-0 shadow"
                >
                  {isCurrent && isPlaying ? (
                    <span className="w-3 h-3 bg-black rounded-sm" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Suggested Journeys */}
      <section className="space-y-4">
        <h3 className="text-lg md:text-2xl font-bold">{t('home_journeys_title')}</h3>
        {journeys.length === 0 ? (
          <div className="text-center py-6 space-y-2">
            <p className="text-sm text-secondary">{t('home_journeys_empty')}</p>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {journeys.map((j, idx) => (
            <div key={idx} className="journey-card bg-surface border border-border rounded-2xl shadow-lg">
              {/* Title + action: stack on narrow, row on wide */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h4 className="text-base md:text-xl font-bold leading-snug">{j.name}</h4>
                  <p className="text-secondary text-sm leading-snug mt-1">{j.description}</p>
                </div>
                <Button
                  size="sm"
                  className="flex-shrink-0 w-fit"
                  onClick={() => {
                    if (j.stages?.length > 0) {
                      handleSelectMood(j.stages[0].mood || 'chill');
                    }
                  }}
                >
                  {t('home_journey_play')}
                </Button>
              </div>
              {/* Stage chips: wrap instead of horizontal-scroll clip */}
              {j.stages?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {j.stages.map((stage: any, sIdx: number) => (
                    <span key={sIdx} className="px-2.5 py-1 bg-white/5 border border-white/5 rounded-lg text-xs text-secondary">
                      <span className="text-primary font-medium">{stage.name}</span>
                      <span className="text-zinc-500"> · {stage.durationMinutes}m</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        )}
      </section>
    </div>
  );
};
