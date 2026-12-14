import { create } from 'zustand';
import { API_BASE_URL, getYouTubeStreamDetails, resolveDeezerFlac } from '../utils/api';
import { useSettingsStore } from './useSettingsStore';
import { useAuthStore } from './useAuthStore';
import { useLibraryStore } from './useLibraryStore';
import { toast } from './useToastStore';
import {
  COMPRESSOR_OFF,
  COMPRESSOR_ON,
  EQ_BAND_COUNT,
  EQ_FREQS,
  HIGH_PASS_FREQ,
  HIGH_PASS_Q,
} from '../audio/dsp';
import { classifyPlayback, historyPayload, HistoryEventPayload } from '../utils/playHistory';

export interface Song {
  id: string;
  title: string;
  artist: string;
  album?: string;
  albumArt: string;
  duration?: number;
  mimeType?: string;
  lyrics?: string[];
  mood?: string[];
  /** Provenance tags carried from feeds — taste pipeline inputs. */
  language?: string;
  era?: string;
  color?: string;
  streamUrl?: string;
  proxyUrl?: string;
  source?: string;
  audioQuality?: string;
  /** The quality pref ('best'|'saver') this streamUrl was resolved under. */
  resolvedQuality?: 'best' | 'saver';
  auto?: boolean;
  reason?: string;
}

let globalAudio: HTMLAudioElement | null = null;

const VOLUME_KEY = 'aura-volume';

function loadVolume(): number {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(VOLUME_KEY) : null;
    const v = raw === null ? 0.8 : parseFloat(raw);
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8;
  } catch {
    return 0.8;
  }
}

const RECENT_KEY = 'aura-recently-played';
const RECENT_LIMIT = 8;
const QUEUE_PERSIST_KEY = 'aura-queue-persist';

function persistQueueState(state: {
  queue: Song[];
  currentSong: Song | null;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  originalQueue: Song[] | null;
}) {
  try {
    if (typeof window === 'undefined') return;
    if (state.queue.length === 0) {
      window.localStorage.removeItem(QUEUE_PERSIST_KEY);
      return;
    }
    const currentIdx = state.currentSong
      ? state.queue.findIndex((s) => s.id === state.currentSong!.id)
      : 0;
    window.localStorage.setItem(
      QUEUE_PERSIST_KEY,
      JSON.stringify({
        queue: state.queue.slice(0, 200),
        currentIdx: Math.max(0, currentIdx),
        shuffle: state.shuffle,
        repeat: state.repeat,
        originalQueue: state.originalQueue ? state.originalQueue.slice(0, 200) : null,
      }),
    );
  } catch {
    // ignore persistence failures
  }
}

function loadPersistedQueue(): {
  queue: Song[];
  currentSong: Song | null;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  originalQueue: Song[] | null;
} | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(QUEUE_PERSIST_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!Array.isArray(p.queue) || p.queue.length === 0) return null;
    const queue: Song[] = p.queue.filter((s: Song) => s && s.id && s.title);
    if (queue.length === 0) return null;
    const idx = typeof p.currentIdx === 'number' ? Math.max(0, Math.min(p.currentIdx, queue.length - 1)) : 0;
    return {
      queue,
      currentSong: queue[idx] || queue[0],
      shuffle: p.shuffle === true,
      repeat: p.repeat === 'all' || p.repeat === 'one' ? p.repeat : 'off',
      originalQueue: Array.isArray(p.originalQueue) ? p.originalQueue : null,
    };
  } catch {
    return null;
  }
}

function loadRecentPlayed(): Song[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(RECENT_KEY) : null;
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((t) => t && t.id && t.title) : [];
  } catch {
    return [];
  }
}

let els: HTMLAudioElement[] = [];
let activeIdx = 0;
const graphed = new WeakSet<HTMLAudioElement>();

let audioCtx: AudioContext | null = null;
let eqNodes: BiquadFilterNode[] = [];
let hpNode: BiquadFilterNode | null = null;
let lowPassNode: BiquadFilterNode | null = null;
let compNode: DynamicsCompressorNode | null = null;
let analyserNode: AnalyserNode | null = null;



function makeElement(): HTMLAudioElement {
  const el = new Audio();
  el.crossOrigin = 'anonymous';
  el.preload = 'auto';
  return el;
}

function getAudioElement(): HTMLAudioElement {
  if (typeof window === 'undefined') {
    if (!globalAudio) globalAudio = {} as HTMLAudioElement;
    return globalAudio;
  }
  if (els.length === 0) els = [makeElement(), makeElement()];
  return els[activeIdx];
}

function readDsp(): { eqGains: number[]; normalizeLoudness: boolean; studioMasterUpscaler: boolean } {
  try {
    const s = useSettingsStore.getState();
    return {
      eqGains: Array.isArray(s.eqGains) ? s.eqGains : new Array(EQ_BAND_COUNT).fill(0),
      normalizeLoudness: s.normalizeLoudness === true,
      studioMasterUpscaler: s.studioMasterUpscaler !== false,
    };
  } catch {
    return { eqGains: new Array(EQ_BAND_COUNT).fill(0), normalizeLoudness: false, studioMasterUpscaler: true };
  }
}

export function getAudioAnalyser(): AnalyserNode | null {
  return analyserNode;
}

export function applyEqGains() {
  const { eqGains, normalizeLoudness } = readDsp();
  eqNodes.forEach((node, i) => {
    if (node) node.gain.value = eqGains[i] ?? 0;
  });
  if (compNode) {
    const c = normalizeLoudness ? COMPRESSOR_ON : COMPRESSOR_OFF;
    compNode.threshold.value = c.threshold;
    compNode.knee.value = c.knee;
    compNode.ratio.value = c.ratio;
    compNode.attack.value = c.attack;
    compNode.release.value = c.release;
  }
}

function ensureGraph(el: HTMLAudioElement) {
  if (typeof window === 'undefined') return;
  const { eqGains, studioMasterUpscaler } = readDsp();
  const hasCustomEq = eqGains.some((g) => g !== 0);
  if (!hasCustomEq && !studioMasterUpscaler) return; // Native direct playback when no enhancements needed
  try {
    if (!audioCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      // Chain: highpass (rumble cut) → 10-band EQ → analyser → compressor
      // → destination. The highpass sits FIRST so it removes sub-audible
      // noise before any EQ boost can amplify it.
      hpNode = audioCtx.createBiquadFilter();
      hpNode.type = 'highpass';
      hpNode.frequency.value = HIGH_PASS_FREQ;
      hpNode.Q.value = HIGH_PASS_Q;
      // 10-band EQ: shelf at both ends, peaking between, then a gentle
      // loudness-leveling compressor before the destination.
      eqNodes = EQ_FREQS.map((freq, i) => {
        const f = audioCtx!.createBiquadFilter();
        f.type = i === 0 ? 'lowshelf' : i === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        if (f.type === 'peaking') f.Q.value = 1.0;
        return f;
      });
       compNode = audioCtx.createDynamicsCompressor();
       lowPassNode = audioCtx.createBiquadFilter();
       lowPassNode.type = 'lowpass';
       lowPassNode.frequency.value = 12000;
       lowPassNode.Q.value = 0.707; // Removes background digital hiss & codec noise

       analyserNode = audioCtx.createAnalyser();
       analyserNode.fftSize = 128;
       analyserNode.smoothingTimeConstant = 0.8;

       hpNode.connect(eqNodes[0]);
       for (let i = 0; i < eqNodes.length - 1; i++) {
         eqNodes[i].connect(eqNodes[i + 1]);
       }
       eqNodes[eqNodes.length - 1].connect(lowPassNode);
       lowPassNode.connect(analyserNode);
       analyserNode.connect(compNode);
       compNode.connect(audioCtx.destination);
      applyEqGains();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => undefined);
    }
    if (graphed.has(el)) return;
    audioCtx.createMediaElementSource(el).connect(hpNode!);
    graphed.add(el);
    const resume = () => audioCtx?.resume().catch(() => undefined);
    window.addEventListener('pointerdown', resume, { once: true });
    window.addEventListener('keydown', resume, { once: true });
  } catch {
    // Web Audio unavailable
  }
}

interface Standby {
  el: HTMLAudioElement;
  songId: string;
  song: Song;
  url: string;
  proxyUrl?: string;
  qualityLabel: string;
  source?: string;
  resolvedQuality?: 'best' | 'saver';
}
let standby: Standby | null = null;
let prefetching = false;
// Guards against overlapping loads: only the latest setCurrentSong may
// attach audio + autoplay. pausedMidLoad records a pause tap that landed
// while the stream URL was still resolving, so the late resolve honors it
// instead of auto-playing against the user's intent.
let loadSeq = 0;
let pausedMidLoad = false;

function dropStandby() {
  if (!standby) {
    prefetching = false;
    return;
  }
  try {
    standby.el.pause();
    standby.el.removeAttribute('src');
    standby.el.load();
  } catch {
    // ignore
  }
  standby = null;
  prefetching = false;
}

// ---------------------------------------------------------------------------
// Speaker handoff ramps.
//
// Switching songs used to hard-stop every audible element the instant a new
// load began: a jarring cut mid-note plus a silent gap while the stream
// resolved. These ramps hand the speakers over gracefully instead — the
// outgoing track fades (~220ms) WHILE the new stream resolves, then the new
// track fades in (~200ms). The single timer channel guarantees only one ramp
// runs at a time, and every capture ends in pause + reset + volume restore,
// so two elements can never sound at once.
// ---------------------------------------------------------------------------

let volRampTimer: ReturnType<typeof setInterval> | null = null;
let volRampTargets: { el: HTMLAudioElement }[] = [];

function cancelVolRamp() {
  if (volRampTimer) {
    clearInterval(volRampTimer);
    volRampTimer = null;
  }
  volRampTargets = [];
}

/**
 * Stop any running ramp where it stands and hard-stop every element it had
 * captured (pause + seek 0 + restore full volume). Use right before a new
 * sound starts or when a load must fall silent immediately.
 */
function finalizeVolRamp() {
  const captured = volRampTargets;
  cancelVolRamp();
  const vol = usePlayerStore.getState().volume;
  for (const t of captured) {
    try {
      t.el.pause();
      t.el.currentTime = 0;
      t.el.volume = vol;
    } catch {
      // ignore
    }
  }
}

/**
 * Ramp every AUDIBLE element down to silence over ~220ms instead of a hard
 * cut. Strict `paused === false` so idle/prefetch elements (and test mocks
 * that leave `paused` undefined) are never captured.
 */
function fadeAudibleOut(ms = 220) {
  cancelVolRamp();
  const seen = new Set<HTMLAudioElement>();
  const consider = (el: HTMLAudioElement | null | undefined) => {
    if (!el || seen.has(el)) return;
    try {
      if (el.paused === false && el.volume > 0) {
        seen.add(el);
        volRampTargets.push({ el });
      }
    } catch {
      // ignore
    }
  };
  consider(globalAudio);
  for (const el of els) consider(el);
  if (volRampTargets.length === 0) return;
  const captured = volRampTargets;
  const steps = Math.max(1, Math.round(ms / 50));
  const startVol = captured.map((t) => {
    try {
      return t.el.volume;
    } catch {
      return usePlayerStore.getState().volume;
    }
  });
  let k = 0;
  volRampTimer = setInterval(() => {
    k += 1;
    const r = Math.max(0, 1 - k / steps);
    captured.forEach((t, i) => {
      try {
        t.el.volume = Math.max(0, startVol[i] * r);
        if (r === 0) {
          t.el.pause();
          t.el.currentTime = 0;
          t.el.volume = usePlayerStore.getState().volume;
        }
      } catch {
        // ignore
      }
    });
    if (r === 0) {
      clearInterval(volRampTimer!);
      volRampTimer = null;
      volRampTargets = [];
    }
  }, 50);
}

/**
 * Ramp a freshly-started track in from silence to the user's volume so the
 * handoff doesn't pop. Always converges to the live store volume (changes
 * mid-ramp are picked up) and restores immediately if paused mid-ramp.
 */
function fadeInAudible(el: HTMLAudioElement, ms = 200) {
  cancelVolRamp();
  volRampTargets = [{ el }];
  const steps = Math.max(1, Math.round(ms / 40));
  let k = 0;
  try {
    el.volume = 0;
  } catch {
    // ignore
  }
  volRampTimer = setInterval(() => {
    k += 1;
    try {
      const target = usePlayerStore.getState().volume;
      if (el.paused) {
        clearInterval(volRampTimer!);
        volRampTimer = null;
        volRampTargets = [];
        el.volume = target;
        return;
      }
      el.volume = k >= steps ? target : Math.min(target, target * (k / steps));
      if (k >= steps) {
        clearInterval(volRampTimer!);
        volRampTimer = null;
        volRampTargets = [];
      }
    } catch {
      // ignore
    }
  }, 40);
}

let mediaSessionWired = false;

function setupMediaSession() {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  if (mediaSessionWired) return;
  mediaSessionWired = true;
  try {
    navigator.mediaSession.setActionHandler('play', () => usePlayerStore.getState().setPlaying(true));
    navigator.mediaSession.setActionHandler('pause', () => usePlayerStore.getState().setPlaying(false));
    navigator.mediaSession.setActionHandler('previoustrack', () => usePlayerStore.getState().prevSong());
    navigator.mediaSession.setActionHandler('nexttrack', () => usePlayerStore.getState().nextSong());
  } catch {
    // Action not supported
  }
}

function updateMediaSession(song: Song | null, playing: boolean) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !song) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title,
      artist: song.artist,
      album: song.album || '',
      artwork: song.albumArt ? [{ src: song.albumArt, sizes: '512x512' }] : [],
    });
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  } catch {
    // Unsupported
  }
}

let sleepTimeout: ReturnType<typeof setTimeout> | null = null;
let sleepFading = false;

let castPlayer: any = null;
let castController: any = null;
let castPoll: ReturnType<typeof setInterval> | null = null;

function castFramework(): any | null {
  try {
    const w = window as any;
    return w?.cast?.framework ? w.cast.framework : null;
  } catch {
    return null;
  }
}

export function isCastAvailable(): boolean {
  return !!castFramework();
}

function stopCastPoll() {
  if (castPoll) {
    clearInterval(castPoll);
    castPoll = null;
  }
}

function startCastPoll() {
  stopCastPoll();
  castPoll = setInterval(() => {
    try {
      const st = usePlayerStore.getState();
      if (!st.casting || !castPlayer) return;
      const { currentTime, duration, playerState } = castPlayer;
      if (typeof currentTime === 'number' && typeof duration === 'number' && duration > 0) {
        st.setProgressSilent((currentTime / duration) * 100, currentTime, duration);
      }
      if (
        playerState === 'IDLE' &&
        (castPlayer.idleReason === 'FINISHED' || (duration > 0 && currentTime >= duration - 0.75))
      ) {
        st.nextSong();
      }
    } catch {
      // ignore
    }
  }, 1000);
}

let castSessionListener = false;

async function loadCastMedia(song: Song, url: string, mimeType: string): Promise<boolean> {
  try {
    const framework = castFramework();
    const w = window as any;
    const session = framework?.CastContext?.getInstance?.().getCurrentSession?.();
    if (!session || !w.chrome?.cast?.media) return false;
    const mediaInfo = new w.chrome.cast.media.MediaInfo(url, (mimeType || 'audio/mp4').split(';')[0]);
    const metadata = new w.chrome.cast.media.GenericMediaMetadata();
    metadata.title = song.title;
    metadata.artist = song.artist;
    if (song.albumArt) metadata.images = [{ url: song.albumArt }];
    mediaInfo.metadata = metadata;
    const request = new w.chrome.cast.media.LoadRequest(mediaInfo);
    request.autoplay = true;
    await session.loadMedia(request);
    return true;
  } catch {
    return false;
  }
}

function cancelSleepFade(set: StoreSet) {
  if (!sleepFading) return;
  if (sleepTimeout) {
    clearTimeout(sleepTimeout);
    sleepTimeout = null;
  }
  sleepFading = false;
  try {
    getAudioElement().volume = usePlayerStore.getState().volume;
  } catch {
    // ignore
  }
  set({ sleepEndsAt: null });
}

export async function resolvePlayableUrl(song: Song): Promise<string | null> {
  try {
    const r = await resolveStream(song);
    return r?.url || null;
  } catch {
    return null;
  }
}

export async function resolveDownloadUrls(song: Song): Promise<{ url: string; proxyUrl?: string } | null> {
  try {
    const r = await resolveStream(song);
    if (!r?.url) return null;
    return { url: r.url, proxyUrl: r.proxyUrl };
  } catch {
    return null;
  }
}

async function resolveStream(
  song: Song,
): Promise<{ url: string; proxyUrl?: string; qualityLabel: string; source?: string; mimeType: string; resolvedQuality?: 'best' | 'saver' } | null> {
  // Saved offline track wins over every network path — works in tunnels,
  // on planes, and when upstream URLs have expired.
  try {
    if (useLibraryStore.getState().isOffline(song.id)) {
      return {
        url: `/offline-track-${song.id}`,
        qualityLabel: 'Offline • saved',
        source: 'Offline',
        mimeType: 'audio/mp4',
      };
    }
  } catch {
    // ignore store failures, fall through to network
  }
  const qualityPref = useSettingsStore.getState().audioQuality;
  // Fast path: reuse a pre-resolved stream URL only if it was resolved under
  // the CURRENT quality preference — otherwise re-resolve so the toggle
  // actually takes effect on already-prefetched queue entries.
  if (song.streamUrl && (!song.resolvedQuality || song.resolvedQuality === qualityPref)) {
    return {
      url: song.streamUrl,
      proxyUrl: song.proxyUrl,
      qualityLabel: song.audioQuality || '~192kbps Opus (Best)',
      source: song.source,
      mimeType: song.mimeType || 'audio/mp4',
      resolvedQuality: song.resolvedQuality,
    };
  }
  // HI-FI path: try Deezer FLAC first when enabled and not in saver mode.
  if (useSettingsStore.getState().hiFi && qualityPref !== 'saver') {
    try {
      const flacResult = await resolveDeezerFlac(song.title, song.artist);
      if (flacResult) {
        return {
          url: flacResult.streamUrl,
          qualityLabel: flacResult.qualityLabel || 'FLAC Lossless (1411kbps)',
          source: flacResult.source || 'Deezer HI-FI',
          mimeType: flacResult.mimeType || 'audio/flac',
          resolvedQuality: qualityPref,
        };
      }
    } catch {
      // Fall through to YouTube/Saavn
    }
  }
  const details = await getYouTubeStreamDetails(song.id, song.title, song.artist, qualityPref);
  if (details?.streamUrl) {
    return {
      url: details.streamUrl,
      proxyUrl: details.proxyUrl || song.proxyUrl,
      qualityLabel: details.qualityLabel || '~192kbps Opus (Best)',
      source: details.source || song.source,
      mimeType: details.mimeType || 'audio/mp4',
      resolvedQuality: qualityPref,
    };
  }
  // No demo-track fallback: playing the wrong song is worse than an
  // honest "unavailable". Callers show a toast and stay idle.
  return null;
}

function normalizeTrack(t: any): Song | null {
  if (!t || typeof t.id !== 'string' || typeof t.title !== 'string') return null;
  return {
    id: t.id,
    title: t.title,
    artist: typeof t.artist === 'string' ? t.artist : typeof t.artists === 'string' ? t.artists : 'Unknown Artist',
    album: typeof t.album === 'string' ? t.album : undefined,
    albumArt: t.albumArt || t.thumbnail || '',
    duration: typeof t.duration === 'number' ? t.duration : undefined,
    streamUrl: typeof t.streamUrl === 'string' ? t.streamUrl : undefined,
    proxyUrl: typeof t.proxyUrl === 'string' ? t.proxyUrl : undefined,
    auto: t.auto === true ? true : undefined,
    reason: typeof t.reason === 'string' ? t.reason.slice(0, 120) : undefined,
    source: typeof t.source === 'string' ? t.source : undefined,
    audioQuality: typeof t.audioQuality === 'string' ? t.audioQuality : undefined,
    language: typeof t.language === 'string' ? t.language : undefined,
    era: typeof t.era === 'string' ? t.era : undefined,
    mood: Array.isArray(t.mood)
      ? t.mood.filter((m: unknown) => typeof m === 'string')
      : typeof t.mood === 'string' && t.mood
        ? [t.mood]
        : undefined,
  };
}

// --- Listen-history session (taste-learning signals) --------------------
// Tracks what actually happened to each track: play start, running position
// (via timeupdate), and the final outcome (complete / skip / partial) so the
// backend can turn real behaviour into decayed taste weights instead of the
// old single "play" ping at position0 (which every non-catalog id dropped).
interface HistSession {
  song: Song;
  pos: number;
  dur: number;
}
let histSession: HistSession | null = null;
let lastCompletedId = '';

function sendHistory(
  eventType: HistoryEventPayload['eventType'],
  song: Song,
  position: number,
  duration: number,
) {
  try {
    const { token, authFetch } = useAuthStore.getState();
    if (!token) return;
    void (async () => {
      try {
        await authFetch('/profiles/me/history', {
          method: 'POST',
          body: JSON.stringify(historyPayload(song, eventType, position, duration)),
        });
      } catch {
        // Analytics failure — never breaks playback.
      }
    })();
  } catch {
    // ignore store failures
  }
}

/**
 * Report a standalone taste signal (save / artist_view) WITHOUT touching
 * the active listening session — the player may still be playing the same
 * track while the user bookmarks it or opens the artist.
 */
export function reportHistorySignal(
  eventType: 'save' | 'artist_view',
  song: Pick<Song, 'id' | 'title' | 'artist'> & Partial<Song>,
): void {
  sendHistory(eventType, song as Song, 0, song.duration || 0);
}

/**
 * Close the open session. `expectedSongId` restricts the flush to the song
 * that actually ended (both audio elements carry handlers), so a stale
 * element can never finalize the wrong session.
 */
function flushHistorySession(
  expectedSongId?: string,
  forcedOutcome?: 'complete',
) {
  const session = histSession;
  if (!session) return;
  if (expectedSongId && session.song.id !== expectedSongId) return;
  histSession = null;
  const { song, pos, dur } = session;
  if (forcedOutcome === 'complete') {
    lastCompletedId = song.id;
    sendHistory('complete', song, Math.max(pos, dur), Math.max(pos, dur));
    return;
  }
  const outcome = classifyPlayback(pos, dur);
  if (outcome === 'complete') lastCompletedId = song.id;
  sendHistory(outcome === 'partial' ? 'play' : outcome, song, pos, dur);
}

/**
 * Called whenever a new track takes playback: finalize whatever was playing
 * before (classified from its last observed position), then report the new
 * start — 'replay' when this exact track was completed earlier.
 */
function recordHistory(song: Song) {
  flushHistorySession();
  histSession = { song, pos: 0, dur: song.duration || 0 };
  sendHistory(song.id === lastCompletedId ? 'replay' : 'play', song, 0, song.duration || 0);
}

type StoreSet = (partial: Partial<PlayerState>) => void;

function upcomingNext(): Song | null {
  const { queue, currentSong } = usePlayerStore.getState();
  if (!queue.length || !currentSong) return null;
  const idx = queue.findIndex((s) => s.id === currentSong.id);
  if (idx === -1) return null;
  return queue[(idx + 1) % queue.length] || null;
}

let fadingEl: HTMLAudioElement | null = null;
let fadeTimer: ReturnType<typeof setInterval> | null = null;

// HARDENED SILENCE: Pause and reset EVERY audio element across global state + DOM
function silenceOthers(keep?: HTMLAudioElement) {
  if (globalAudio && globalAudio !== keep) {
    try {
      globalAudio.pause();
      globalAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  for (const el of els) {
    if (el && el !== keep) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // ignore
      }
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const allAudios = document.querySelectorAll('audio');
      allAudios.forEach((a) => {
        if (a !== keep) {
          try {
            a.pause();
            a.currentTime = 0;
          } catch {
            // ignore
          }
        }
      });
    } catch {
      // ignore
    }
  }
}

function cancelFade(snapVolume?: number) {
  if (fadeTimer) {
    clearInterval(fadeTimer);
    fadeTimer = null;
  }
  if (fadingEl) {
    try {
      fadingEl.pause();
    } catch {
      // ignore
    }
    fadingEl = null;
  }
  if (snapVolume !== undefined) {
    try {
      getAudioElement().volume = usePlayerStore.getState().volume;
    } catch {
      // ignore
    }
  }
}

async function prefetchNext() {
  if (prefetching || standby || typeof window === 'undefined') return;
  const next = upcomingNext();
  if (!next || next.streamUrl?.startsWith('blob:')) return;
  // Data-saving: warm the resolve cache below but never open a second
  // network stream (standby el.src/load) — the crossfade transition pays
  // the resolve cost on demand instead.
  let dataSaver = false;
  try {
    dataSaver = useSettingsStore.getState().audioQuality === 'saver';
  } catch {
    dataSaver = false;
  }
  // If the queued track already carries a URL, only a crossfade standby
  // element is still missing — build it below without refetching.
  if (next.streamUrl) {
    if (dataSaver) return;
    let crossfadeSec = 3;
    try {
      crossfadeSec = useSettingsStore.getState().crossfadeSec;
    } catch {
      crossfadeSec = 3;
    }
    if (crossfadeSec <= 0) return;
    try {
      const el = els[1 - activeIdx];
      ensureGraph(el);
      el.volume = usePlayerStore.getState().volume;
      el.preload = 'auto';
      el.src = next.streamUrl;
      try {
        el.load();
      } catch {
        // ignore
      }
      standby = { el, songId: next.id, song: next, url: next.streamUrl, proxyUrl: next.proxyUrl, qualityLabel: next.audioQuality || '', source: next.source, resolvedQuality: next.resolvedQuality };
    } catch {
      standby = null;
    }
    return;
  }
  prefetching = true;
  try {
    // Always warm the stream-URL cache for the upcoming track so tapping
    // next (or autoplay advancing) hits resolveStream's fast path instead
    // of waiting on a cold yt-dlp resolve.
    const r = await resolveStream(next);
    if (!r) return;
    try {
      const { queue } = usePlayerStore.getState();
      const idx = queue.findIndex((s) => s.id === next.id);
      if (idx >= 0) {
        const q = [...queue];
        q[idx] = { ...q[idx], streamUrl: r.url, proxyUrl: r.proxyUrl || q[idx].proxyUrl, audioQuality: r.qualityLabel, source: r.source || q[idx].source, mimeType: r.mimeType, resolvedQuality: r.resolvedQuality };
        usePlayerStore.setState({ queue: q });
      } else {
        next.streamUrl = r.url;
        next.resolvedQuality = r.resolvedQuality;
        if (r.proxyUrl) next.proxyUrl = r.proxyUrl;
      }
    } catch {
      // ignore cache-stash failures
    }
    // Data-saver: cache the resolved URL but don't open a second stream.
    if (dataSaver) return;
    let crossfadeSec = 3;
    try {
      crossfadeSec = useSettingsStore.getState().crossfadeSec;
    } catch {
      crossfadeSec = 3;
    }
    if (crossfadeSec <= 0) return;
    const el = els[1 - activeIdx];
    ensureGraph(el);
    el.volume = usePlayerStore.getState().volume;
    el.preload = 'auto';
    el.src = r.url;
    try {
      el.load();
    } catch {
      // ignore
    }
    standby = { el, songId: next.id, song: next, url: r.url, proxyUrl: r.proxyUrl, qualityLabel: r.qualityLabel, source: r.source, resolvedQuality: r.resolvedQuality };
  } catch {
    standby = null;
  } finally {
    if (!standby) prefetching = false;
  }
}

function attachTimeHandlers(el: HTMLAudioElement, set: StoreSet, songId?: string) {
  el.ontimeupdate = () => {
    if (el.duration && !isNaN(el.duration)) {
      set({
        currentTime: el.currentTime,
        duration: el.duration,
        progress: (el.currentTime / el.duration) * 100,
      });
      const remaining = el.duration - el.currentTime;
      if (remaining < 20 && el.duration > 45) {
        prefetchNext().catch(() => undefined);
      }
    }
    // Keep the open history session's position fresh so the final
    // classification (complete / skip / partial) reflects reality.
    const session = histSession;
    if (session && songId && session.song.id === songId) {
      session.pos = el.currentTime;
      if (el.duration && !isNaN(el.duration)) session.dur = el.duration;
    }
  };
  el.onended = () => {
    // The track genuinely finished on this element — report it as a
    // complete listen even if the queue stops here (nothing else would
    // ever finalize the session).
    flushHistorySession(songId, 'complete');
    // A tap-to-play load is already resolving on (possibly) the other
    // element — it owns playback now. Auto-advancing here would start a
    // second load and the two resolutions can land on different elements,
    // leaving both sounding at once.
    if (usePlayerStore.getState().isLoadingAudio) return;
    // User opt-out: stop after each track. Explicit next/prev taps and
    // Reels swipe-advance call nextSong/autoplay directly and still work.
    let autoplayNext = true;
    try {
      autoplayNext = useSettingsStore.getState().autoplayNext;
    } catch {
      autoplayNext = true;
    }
    if (!autoplayNext) return;
    const next = upcomingNext();
    let crossfadeSec = 3;
    try {
      crossfadeSec = useSettingsStore.getState().crossfadeSec;
    } catch {
      crossfadeSec = 3;
    }
    if (next && standby && standby.songId === next.id && standby.el.readyState >= 2) {
      adoptStandby(next, set, crossfadeSec);
    } else {
      usePlayerStore.getState().nextSong();
    }
  };
}

function adoptStandby(song: Song, set: StoreSet, fadeSec: number) {
  const sb = standby;
  if (!sb) return;
  standby = null;
  prefetching = false;
  cancelFade();
  const old = els[activeIdx];
  activeIdx = 1 - activeIdx;
  const el = els[activeIdx];
  silenceOthers(el);
  const userVol = usePlayerStore.getState().volume;
  attachTimeHandlers(el, set, song.id);
  const updatedSong = { ...song, audioQuality: sb.qualityLabel, source: sb.source || song.source, proxyUrl: sb.proxyUrl || song.proxyUrl, resolvedQuality: sb.resolvedQuality };
  set({
    currentSong: updatedSong,
    isPlaying: true,
    isLoadingAudio: false,
    currentTime: 0,
    progress: 0,
    duration: el.duration && !isNaN(el.duration) ? el.duration : song.duration || 180,
  });
  ensureGraph(el);
  if (fadeSec > 0) {
    fadingEl = old;
    el.volume = 0;
    el.play()
      .then(() => set({ isPlaying: true }))
      .catch(() => set({ isPlaying: true }));
    const steps = Math.max(4, Math.round(fadeSec * 10));
    let step = 0;
    fadeTimer = setInterval(() => {
      step++;
      const t = Math.min(1, step / steps);
      try {
        el.volume = userVol * t;
        old.volume = userVol * (1 - t);
      } catch {
        // ignore
      }
      if (t >= 1) {
        try {
          old.volume = userVol;
          old.pause();
        } catch {
          // ignore
        }
        fadingEl = null;
        if (fadeTimer) {
          clearInterval(fadeTimer);
          fadeTimer = null;
        }
      }
    }, 100);
  } else {
    try {
      old.pause();
    } catch {
      // ignore
    }
    el.volume = userVol;
    el.play()
      .then(() => set({ isPlaying: true }))
      .catch(() => set({ isPlaying: true }));
  }
  setupMediaSession();
  updateMediaSession(updatedSong, true);
  recordHistory(updatedSong);
  prefetchNext().catch(() => undefined);
}

interface PlayerState {
  currentSong: Song | null;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  volume: number;
  progress: number;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  queue: Song[];
  originalQueue: Song[] | null;
  recentlyPlayed: Song[];
  sleepEndsAt: number | null;

  // Actions
  setCurrentSong: (song: Song) => Promise<void>;
  playSong: (song: Song, queue?: Song[], refreshRelated?: boolean) => Promise<void>;
  refreshRelatedQueue: (song: Song) => Promise<void>;
  togglePlay: () => void;
  setPlaying: (playing: boolean) => void;
  setVolume: (volume: number) => void;
  setProgress: (progress: number) => void;
  nextSong: () => void;
  prevSong: () => void;
  autoplay: () => Promise<void>;
  setShuffle: (shuffle: boolean) => void;
  setRepeat: (repeat: 'off' | 'all' | 'one') => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  setQueue: (songs: Song[]) => void;
  playNext: (song: Song) => void;
  addToQueue: (song: Song) => void;
  removeFromQueue: (id: string) => void;
  clearQueue: () => void;
  setSleepTimer: (minutes: number | null) => void;
  refreshEq: () => void;
  casting: boolean;
  startCasting: () => Promise<boolean>;
  stopCasting: () => void;
  setProgressSilent: (percent: number, time: number, duration: number) => void;
}

const persisted = loadPersistedQueue();

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentSong: persisted?.currentSong ?? null,
  isPlaying: false,
  isLoadingAudio: false,
  volume: loadVolume(),
  progress: 0,
  currentTime: 0,
  duration: 180,
  shuffle: persisted?.shuffle ?? false,
  repeat: persisted?.repeat ?? 'off',
  queue: persisted?.queue ?? [],
  originalQueue: persisted?.originalQueue ?? null,
  recentlyPlayed: loadRecentPlayed(),
  sleepEndsAt: null,
  casting: false,

  setCurrentSong: async (song) => {
    // HAND OFF THE SPEAKERS GRACEFULLY: ramp whatever is audible down while
    // the new stream resolves (a reel tap must not chop the song mid-note).
    // The outgoing ramp always ends in pause + reset, and the incoming track
    // fades in on play — one sound at a time, never a jarring cut.
    cancelFade();
    dropStandby();
    cancelVolRamp();
    const seq = ++loadSeq;
    pausedMidLoad = false;

    const audio = getAudioElement();
    fadeAudibleOut();

    if (get().casting) {
      finalizeVolRamp();
      set({ currentSong: song, isPlaying: false, isLoadingAudio: true, currentTime: 0, progress: 0 });
      try {
        audio.pause();
      } catch {
        // ignore
      }
      const r = await resolveStream(song);
      if (seq !== loadSeq) return;
      if (!r) {
        toast('This song is unavailable right now');
        set({ isLoadingAudio: false, isPlaying: false });
        return;
      }
      const updatedSong = { ...song, audioQuality: r.qualityLabel, source: r.source || song.source, mimeType: r.mimeType, resolvedQuality: r.resolvedQuality };
      const ok = await loadCastMedia(updatedSong, r.url, r.mimeType);
      if (seq !== loadSeq) return;
      set({ currentSong: updatedSong, isPlaying: ok, isLoadingAudio: false });
      if (ok) recordHistory(updatedSong);
      return;
    }

    // Old track keeps FADE-OUTING while we resolve — no hard stop up front,
    // and the ramp owns every audible element so nothing overlaps the song.
    set({ currentSong: song, isPlaying: false, isLoadingAudio: true, currentTime: 0, progress: 0 });

    const r = await resolveStream(song);
    // A newer load superseded this one — stay silent.
    if (seq !== loadSeq) return;
    // User hit pause while resolving — honor it instead of auto-playing.
    if (pausedMidLoad) {
      pausedMidLoad = false;
      finalizeVolRamp();
      silenceOthers();
      set({ isLoadingAudio: false, isPlaying: false });
      return;
    }
    if (!r) {
      finalizeVolRamp();
      silenceOthers();
      toast('This song is unavailable right now');
      set({ isLoadingAudio: false, isPlaying: false });
      return;
    }
    const updatedSong = { ...song, audioQuality: r.qualityLabel, source: r.source || song.source, resolvedQuality: r.resolvedQuality };
    set({ currentSong: updatedSong });

    // The active element may have flipped under us while we resolved
    // (gapless auto-advance won the race: it adopted the standby element and
    // is playing there now). Finishing on the STALE snapshot would leave two
    // elements sounding at once — with pause wired to the other one, so the
    // old song never stops. Always finish on the LIVE element instead.
    let live = getAudioElement();
    if (live !== audio) {
      try {
        audio.pause();
        audio.removeAttribute('src');
        const staleFb = (audio as any).__proxyFallback;
        if (staleFb) audio.removeEventListener('error', staleFb);
        (audio as any).__proxyFallback = null;
      } catch {
        // ignore
      }
      silenceOthers(live);
      live = getAudioElement();
    }
    const audioEl = live;

    ensureGraph(audioEl);
    // Full handover point: stop the outgoing ramp for good (it ends in
    // pause + restored volume) and start this track from silence so
    // markPlaying can fade it IN instead of it popping at full blast.
    finalizeVolRamp();
    try {
      audioEl.pause();
      audioEl.currentTime = 0;
    } catch {
      // ignore
    }
    audioEl.volume = 0;
    audioEl.preload = 'auto';
    // Drop any stale one-shot fallback from the previous track on this element.
    try {
      const prev = (audioEl as any).__proxyFallback;
      if (prev) audioEl.removeEventListener('error', prev);
      (audioEl as any).__proxyFallback = null;
    } catch {
      // ignore
    }
    audioEl.src = r.url;
    try {
      audioEl.load();
    } catch {
      // ignore
    }
    // If the direct upstream URL fails (expired/blocked), retry once via the
    // same-origin proxy, which is CORS-safe for the EQ graph. With
    // crossOrigin='anonymous', a CORS failure surfaces as an error event
    // instead of silent output. Only while still buffering — never restart
    // a song that is already playing audibly.
    const markPlaying = () => {
      if (seq !== loadSeq) return;
      fadeInAudible(audioEl);
      set({ isPlaying: true, isLoadingAudio: false });
      prefetchNext().catch(() => undefined);
    };
    const markIdle = () => {
      if (seq !== loadSeq) return;
      // Failed start — never leave the element muted for the next play.
      finalizeVolRamp();
      try {
        audioEl.volume = get().volume;
      } catch {
        // ignore
      }
      if (r.url.startsWith('/offline-track-')) {
        // Offline bytes gone (browser evicted the cache) — drop the stale
        // entry so the tick disappears and the next tap re-downloads.
        try {
          useLibraryStore.getState().removeOffline(song.id).catch(() => undefined);
        } catch {
          // ignore
        }
      }
      set({ isPlaying: false, isLoadingAudio: false });
    };
    const tryProxyOnce = () => {
      if (!r.proxyUrl || r.proxyUrl === r.url || audioEl.src === r.proxyUrl) return false;
      try {
        audioEl.src = r.proxyUrl;
        audioEl.load();
        audioEl.play().then(markPlaying).catch(() => markIdle());
        return true;
      } catch {
        return false;
      }
    };
    if (r.proxyUrl && r.proxyUrl !== r.url) {
      const proxy = r.proxyUrl;
      const fallback = () => {
        if (audioEl.readyState >= 2) return;
        if (seq !== loadSeq) return;
        try {
          if (audioEl.src !== proxy) {
            audioEl.src = proxy;
            audioEl.load();
            audioEl.play().then(markPlaying).catch(() => markIdle());
          }
        } catch {
          markIdle();
        }
      };
      (audioEl as any).__proxyFallback = fallback;
      audioEl.addEventListener('error', fallback, { once: true });
    }
    attachTimeHandlers(audioEl, set, updatedSong.id);

    audioEl.play()
      .then(markPlaying)
      .catch((e) => {
        console.log('Audio playback start:', e);
        if (seq !== loadSeq) return;
        // play() rejected (interrupted / not allowed / dead URL) — retry via
        // proxy once before honestly reporting idle. Never claim playing
        // while silent: a lying play icon is the "button not working" bug.
        if (!tryProxyOnce()) markIdle();
      });

    setupMediaSession();
    updateMediaSession(updatedSong, true);
    recordHistory(updatedSong);
  },

  playSong: async (song, newQueue, refreshRelated = false) => {
    cancelSleepFade(set);
    if (newQueue && newQueue.length > 0) {
      set({ queue: newQueue });
      persistQueueState({ ...get(), queue: newQueue });
    }
    set((state) => {
      const recent = [
        song,
        ...state.recentlyPlayed.filter((t) => t.id !== song.id),
      ].slice(0, RECENT_LIMIT);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
      } catch {
        // ignore
      }
      return { recentlyPlayed: recent };
    });
    await get().setCurrentSong(song);
    if (refreshRelated) {
      get().refreshRelatedQueue(song).catch(() => undefined);
    }
  },

  refreshRelatedQueue: async (song) => {
    try {
      const params = new URLSearchParams({
        title: song.title,
        artist: song.artist,
        limit: '10',
      });
      const res = await fetch(`${API_BASE_URL}/tracks/autoplay?${params.toString()}`);
      if (!res.ok) return;
      const raw = (await res.json()) as any[];
      const st = get();
      if (st.currentSong?.id !== song.id || !Array.isArray(raw)) return;
      const heard = new Set<string>([
        song.id,
        ...st.queue.map((s) => s.id),
        ...st.recentlyPlayed.map((s) => s.id),
      ]);
      let fresh = raw
        .map(normalizeTrack)
        .filter((t): t is Song => !!t && !heard.has(t.id));
      if (fresh.length === 0) {
        fresh = raw
          .map(normalizeTrack)
          .filter((t): t is Song => !!t && t.id !== song.id);
        if (fresh.length === 0) return;
      }
      // Mark autoplay additions so Up Next can show them distinctly with
      // their "why" reason, JioSaavn-style.
      fresh = fresh.map((t) => ({ ...t, auto: true as const }));
      set({ queue: [song, ...fresh] });
    } catch {
      // ignore
    }
  },

  togglePlay: () => {
    const audio = getAudioElement();
    const { isPlaying, currentSong } = get();
    if (!currentSong) return;

    if (get().casting && castController) {
      try {
        castController.playOrPause();
      } catch {
        // ignore
      }
      set({ isPlaying: !isPlaying });
      updateMediaSession(currentSong, !isPlaying);
      return;
    }
    if (isPlaying) {
      if (get().isLoadingAudio) pausedMidLoad = true;
      audio.pause();
      cancelFade(get().volume);
      set({ isPlaying: false });
    } else {
      if (get().isLoadingAudio) {
        // Still resolving — the pending load starts playback itself when
        // ready. Just record the intent, don't play a sourceless element
        // (that rejection is what wedged the button in a lying state).
        pausedMidLoad = false;
        return;
      }
      cancelSleepFade(set);
      silenceOthers(audio);
      audio.play().catch(e => console.log('Audio play error:', e));
      set({ isPlaying: true });
    }
    setupMediaSession();
    updateMediaSession(currentSong, !isPlaying);
  },

  setPlaying: (playing) => {
    if (get().casting && castController) {
      try {
        if (playing) castController.play();
        else castController.pause();
      } catch {
        // ignore
      }
      set({ isPlaying: playing });
      updateMediaSession(get().currentSong, playing);
      return;
    }
    const audio = getAudioElement();
    if (playing) {
      pausedMidLoad = false;
      if (get().isLoadingAudio) return;
      cancelSleepFade(set);
      silenceOthers(audio);
      audio.play().catch(e => console.log('Audio play error:', e));
    } else {
      if (get().isLoadingAudio) pausedMidLoad = true;
      audio.pause();
      cancelFade(get().volume);
    }
    set({ isPlaying: playing });
    setupMediaSession();
    updateMediaSession(get().currentSong, playing);
  },

  setVolume: (volume) => {
    if (get().casting && castController) {
      try {
        castController.setVolumeLevel(volume);
      } catch {
        // ignore
      }
    }
    const audio = getAudioElement();
    audio.volume = volume;
    if (standby) {
      try {
        standby.el.volume = volume;
      } catch {
        // ignore
      }
    }
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      // ignore
    }
    set({ volume });
  },

  refreshEq: () => {
    applyEqGains();
  },

  setProgress: (percent) => {
    const st = get();
    if (st.casting && castController && castPlayer && st.duration > 0) {
      const t = (percent / 100) * st.duration;
      try {
        castPlayer.currentTime = t;
        castController.seek();
      } catch {
        // ignore
      }
      set({ progress: percent, currentTime: t });
      return;
    }
    const audio = getAudioElement();
    if (audio.duration && !isNaN(audio.duration)) {
      audio.currentTime = (percent / 100) * audio.duration;
      set({ progress: percent, currentTime: audio.currentTime });
    }
  },
  
  nextSong: () => {
    const { queue, currentSong, repeat } = get();
    if (repeat === 'one' && currentSong) {
      try {
        const audio = getAudioElement();
        if (!audio.src) {
          get().setCurrentSong(currentSong);
          return;
        }
        silenceOthers(audio);
        audio.currentTime = 0;
        audio.play().catch(() => undefined);
        set({ currentTime: 0, progress: 0, isPlaying: true });
        updateMediaSession(currentSong, true);
      } catch {
        // ignore
      }
      return;
    }
    if (!queue.length) {
      get().autoplay().catch(() => undefined);
      return;
    }
    const currentIndex = queue.findIndex((s) => s.id === currentSong?.id);
    if (currentIndex === -1) {
      get().setCurrentSong(queue[0]);
      return;
    }
    const nextIndex = currentIndex + 1;
    // Auto-load more when approaching end of queue (Echo-Music style:
    // pre-fetch related tracks when ≤5 items remain so playback never
    // hits a dead end).
    if (nextIndex >= queue.length - 5 && currentSong) {
      get().refreshRelatedQueue(currentSong).catch(() => undefined);
    }
    if (nextIndex < queue.length) {
      get().setCurrentSong(queue[nextIndex]);
      return;
    }
    if (repeat === 'all') {
      get().setCurrentSong(queue[0]);
      return;
    }
    get().autoplay().catch(() => undefined);
  },

  autoplay: async () => {
    const currentSong = get().currentSong;
    if (!currentSong) return;
    const autoId = currentSong.id;
    set({ isLoadingAudio: true });
    try {
      const params = new URLSearchParams({
        title: currentSong.title,
        artist: currentSong.artist,
        limit: '12',
      });
      const res = await fetch(`${API_BASE_URL}/tracks/autoplay?${params.toString()}`);
      if (!res.ok) throw new Error('autoplay unavailable');
      const raw = (await res.json()) as any[];
      const heard = new Set<string>([
        currentSong.id,
        ...get().queue.map((s) => s.id),
        ...get().recentlyPlayed.map((s) => s.id),
      ]);
      const fresh = (Array.isArray(raw) ? raw : [])
        .map(normalizeTrack)
        .filter((t): t is Song => !!t && !heard.has(t.id))
        .map((t) => ({ ...t, auto: true as const }));
      if (fresh.length === 0) throw new Error('no autoplay tracks');
      // User skipped while we were fetching — don't graft tracks onto the
      // new queue or hijack playback to a stale suggestion.
      if (get().currentSong?.id !== autoId) return;
      set((state) => ({ queue: [...state.queue, ...fresh] }));
      toast('Autoplay: queued similar songs');
      await get().setCurrentSong(fresh[0]);
    } catch {
      set({ isLoadingAudio: false });
    }
  },
  
  prevSong: () => {
    const { queue, currentSong } = get();
    if (!queue.length) return;
    // Echo-Music behavior: if more than 3 seconds in, restart the
    // current track instead of jumping to the previous one. This is
    // the standard streaming-app convention.
    const audio = getAudioElement();
    if (audio.currentTime > 3) {
      try {
        audio.currentTime = 0;
        set({ currentTime: 0, progress: 0 });
      } catch {
        // ignore
      }
      return;
    }
    const currentIndex = queue.findIndex((s) => s.id === currentSong?.id);
    if (currentIndex === -1) {
      get().setCurrentSong(queue[0]);
      return;
    }
    const prevIndex = (currentIndex - 1 + queue.length) % queue.length;
    get().setCurrentSong(queue[prevIndex]);
  },
  
  setShuffle: (shuffle: boolean) => {
    set({ shuffle });
    persistQueueState(get());
  },
  setRepeat: (repeat: 'off' | 'all' | 'one') => {
    set({ repeat });
    persistQueueState(get());
  },
  toggleShuffle: () => {
    const { shuffle, queue, currentSong, originalQueue } = get();
    if (!shuffle && queue.length > 1) {
      // Enabling: save original order, keep current first, Fisher-Yates
      // the rest. nextSong walks the (now shuffled) queue linearly.
      const rest = queue.filter((s) => s.id !== currentSong?.id);
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      const head = currentSong
        ? [queue.find((s) => s.id === currentSong.id) || currentSong, ...rest]
        : rest;
      set({ shuffle: true, queue: head, originalQueue: queue });
      persistQueueState({ ...get(), queue: head, originalQueue: queue });
      return;
    }
    // Disabling: restore original queue order
    const restored = originalQueue && originalQueue.length > 0 ? originalQueue : queue;
    set({ shuffle: false, queue: restored, originalQueue: null });
    persistQueueState({ ...get(), queue: restored, originalQueue: null });
  },
  toggleRepeat: () => {
    set((state) => ({
      repeat: state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off'
    }));
    persistQueueState(get());
  },
  setQueue: (queue) => {
    set({ queue });
    persistQueueState({ ...get(), queue });
  },

  // Echo-Music playNext: insert song right after the current track.
  // Respects shuffle order (inserted items go into the shuffled queue
  // at position currentIndex + 1 so they play next regardless of order).
  playNext: (song) => {
    const { queue, currentSong } = get();
    const withoutDup = queue.filter((s) => s.id !== song.id);
    const currentIdx = currentSong
      ? withoutDup.findIndex((s) => s.id === currentSong.id)
      : -1;
    const insertAt = currentIdx >= 0 ? currentIdx + 1 : withoutDup.length;
    const next = [...withoutDup.slice(0, insertAt), song, ...withoutDup.slice(insertAt)];
    set({ queue: next });
    persistQueueState({ ...get(), queue: next });
    toast(`Playing next: ${song.title}`);
  },

  // Echo-Music addToQueue: append song to the end of the queue.
  addToQueue: (song) => {
    const { queue } = get();
    const withoutDup = queue.filter((s) => s.id !== song.id);
    const next = [...withoutDup, song];
    set({ queue: next });
    persistQueueState({ ...get(), queue: next });
    toast(`Added to queue: ${song.title}`);
  },

  removeFromQueue: (id) => {
    set((state) => {
      const queue = state.queue.filter((s) => s.id !== id);
      persistQueueState({ ...state, queue });
      return { queue };
    });
  },

  clearQueue: () => {
    set((state) => {
      const queue = state.currentSong
        ? state.queue.filter((s) => s.id === state.currentSong?.id)
        : [];
      persistQueueState({ ...state, queue });
      return { queue };
    });
  },

  setProgressSilent: (percent, time, duration) => {
    set({ progress: percent, currentTime: time, duration });
  },

  startCasting: async () => {
    const framework = castFramework();
    if (!framework) return false;
    try {
      const context = framework.CastContext.getInstance();
      if (!castSessionListener) {
        castSessionListener = true;
        context.addEventListener(
          framework.CastContextEventType.SESSION_STATE_CHANGED,
          () => {
            try {
              const session = context.getCurrentSession();
              if (!session) {
                stopCastPoll();
                castPlayer = null;
                castController = null;
                usePlayerStore.setState({ casting: false });
              }
            } catch {
              // ignore
            }
          },
        );
      }
      await context.requestSession();
      const w = window as any;
      castPlayer = new framework.RemotePlayer();
      castController = new framework.RemotePlayerController(castPlayer);
      try {
        getAudioElement().pause();
      } catch {
        // ignore
      }
      set({ casting: true, isPlaying: false });
      const current = get().currentSong;
      if (current) {
        const r = await resolveStream(current);
        if (!r) {
          toast('This song is unavailable right now');
          await usePlayerStore.getState().stopCasting();
          return false;
        }
        const updated = { ...current, audioQuality: r.qualityLabel, source: r.source || current.source, mimeType: r.mimeType, resolvedQuality: r.resolvedQuality };
        set({ currentSong: updated, isPlaying: true, isLoadingAudio: false });
        const ok = await loadCastMedia(updated, r.url, r.mimeType);
        if (!ok) {
          await usePlayerStore.getState().stopCasting();
          return false;
        }
        startCastPoll();
      }
      return true;
    } catch {
      return false;
    }
  },

  stopCasting: () => {
    try {
      castFramework()?.CastContext?.getInstance?.().endCurrentSession?.(true);
    } catch {
      // ignore
    }
    stopCastPoll();
    castPlayer = null;
    castController = null;
    set({ casting: false });
  },

  setSleepTimer: (minutes) => {
    if (sleepTimeout) {
      clearTimeout(sleepTimeout);
      sleepTimeout = null;
    }
    sleepFading = false;
    if (minutes === null || minutes <= 0) {
      try {
        getAudioElement().volume = get().volume;
      } catch {
        // ignore
      }
      set({ sleepEndsAt: null });
      return;
    }
    const clamped = Math.min(180, Math.max(1, Math.round(minutes)));
    set({ sleepEndsAt: Date.now() + clamped * 60000 });
    sleepTimeout = setTimeout(() => {
      sleepFading = true;
      cancelFade();
      const elsToFade = [getAudioElement(), fadingEl].filter(
        (el): el is HTMLAudioElement => !!el,
      );
      const startVol = get().volume;
      let step = 0;
      const tick = () => {
        step++;
        const v = Math.max(0, startVol * (1 - step / 20));
        elsToFade.forEach((el) => {
          try {
            el.volume = v;
          } catch {
            // ignore
          }
        });
        if (step >= 20) {
          try {
            getAudioElement().pause();
          } catch {
            // ignore
          }
          cancelFade(startVol);
          sleepFading = false;
          sleepTimeout = null;
          set({ isPlaying: false, sleepEndsAt: null });
          updateMediaSession(get().currentSong, false);
        } else {
          sleepTimeout = setTimeout(tick, 500);
        }
      };
      tick();
    }, clamped * 60000);
  },
}));
