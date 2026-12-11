import { create } from 'zustand';
import { applyEqGains } from './usePlayerStore';

import type { Lang } from '../i18n/strings';
import {
  EQ_PRESETS,
  eqPresetById,
  migrateLegacyEq,
  sanitizeEqGains,
} from '../audio/dsp';

export type AudioQualityPref = 'best' | 'saver';
export type ThemePref = 'dark' | 'light';
export type AccentId = 'frost' | 'green' | 'violet' | 'rose' | 'sky';
export type LyricSize = 's' | 'm' | 'l';

export const ACCENTS: Array<{ id: AccentId; name: string; hex: string }> = [
  { id: 'frost', name: 'Frost', hex: '#F5F5F5' },
  { id: 'green', name: 'Leaf', hex: '#1DB954' },
  { id: 'violet', name: 'Violet', hex: '#8B5CF6' },
  { id: 'rose', name: 'Rose', hex: '#F43F5E' },
  { id: 'sky', name: 'Sky', hex: '#38BDF8' },
];

export const MUSIC_LANGUAGES = [
  { id: 'tamil', name: 'Tamil (தமிழ்)', flag: '🇮🇳', query: 'tamil songs' },
  { id: 'english', name: 'English', flag: '🌐', query: 'english songs' },
  { id: 'hindi', name: 'Hindi (हिंदी)', flag: '🇮🇳', query: 'hindi songs' },
  { id: 'telugu', name: 'Telugu (తెలుగు)', flag: '🇮🇳', query: 'telugu songs' },
  { id: 'malayalam', name: 'Malayalam (മലയാളം)', flag: '🇮🇳', query: 'malayalam songs' },
  { id: 'kannada', name: 'Kannada (கன்னட)', flag: '🇮🇳', query: 'kannada songs' },
];

const SETTINGS_KEY = 'aura-settings';

/** 10-band EQ gains in dB, indexed to match EQ_FREQS in audio/dsp. */
export type EqGains = number[];

interface PersistedSettings {
  audioQuality: AudioQualityPref;
  /** When true, attempts Deezer HI-FI FLAC streams before falling back to YouTube/Saavn. */
  hiFi: boolean;
  /** Advance to the next queue item automatically when a track ends.
   *  Default ON (classic behaviour); OFF stops after each track. Explicit
   *  next/prev taps and Reels swipe-advance are unaffected. */
  autoplayNext: boolean;
  karaokeAutoscroll: boolean;
  accent: AccentId;
  glow: boolean;
  lyricSize: LyricSize;
  eqGains: EqGains;
  eqPreset: string;
  normalizeLoudness: boolean;
  studioMasterUpscaler: boolean;
   spatialAudio: boolean;
   crystalClarity: boolean;
   showMandala: boolean;
   beatReactiveColors: boolean;
   mandalaIntensity: number;
   mandalaSpeed: number;
   mandalaColorMode: string;
   crossfadeSec: number;
  lang: Lang;
  displayName: string;
  favoriteMoods: string[];
  favoriteComposers: string[];
  selectedLanguages: string[];
  isOnboarded: boolean;
}

function clampDb(v: unknown): number {
  const n = typeof v === 'number' ? v : parseFloat(v as string);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-12, Math.min(12, Math.round(n * 2) / 2));
}

const VALID_ACCENTS: AccentId[] = ['frost', 'green', 'violet', 'rose', 'sky'];

function loadSettings(): PersistedSettings {
    const fallback: PersistedSettings = {
      audioQuality: 'best',
      hiFi: true,
      autoplayNext: true,
    karaokeAutoscroll: true,
    accent: 'frost',
    glow: true,
    lyricSize: 'm',
    eqGains: new Array(10).fill(0),
    eqPreset: 'flat',
    normalizeLoudness: false,
    studioMasterUpscaler: true,
    spatialAudio: false,
    crystalClarity: false,
    showMandala: true,
    beatReactiveColors: true,
    mandalaIntensity: 1.0,
    mandalaSpeed: 1.0,
    mandalaColorMode: 'golden',
    crossfadeSec: 3,
    lang: 'en',
    displayName: '',
    favoriteMoods: [],
    favoriteComposers: [],
    selectedLanguages: ['tamil'],
    isOnboarded: false,
  };
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(SETTINGS_KEY) : null;
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedSettings> & {
      gapless?: boolean;
      eq?: { low?: unknown; mid?: unknown; high?: unknown };
    };
    // New 10-band shape wins; otherwise upgrade the legacy 3-band object.
    const eqGains = Array.isArray(parsed.eqGains)
      ? sanitizeEqGains(parsed.eqGains)
      : parsed.eq && typeof parsed.eq === 'object'
        ? migrateLegacyEq(parsed.eq.low, parsed.eq.mid, parsed.eq.high)
        : [...fallback.eqGains];
    const crossfadeSec =
      typeof parsed.crossfadeSec === 'number'
        ? Math.max(0, Math.min(6, parsed.crossfadeSec))
        : parsed.gapless === false
          ? 0
          : 3;
    return {
      audioQuality: parsed.audioQuality === 'saver' ? 'saver' : 'best',
      hiFi: parsed.hiFi === true,
      autoplayNext: parsed.autoplayNext !== false,
      karaokeAutoscroll: parsed.karaokeAutoscroll !== false,
      accent: VALID_ACCENTS.includes(parsed.accent as AccentId) ? (parsed.accent as AccentId) : 'frost',
      glow: parsed.glow !== false,
      lyricSize: parsed.lyricSize === 's' || parsed.lyricSize === 'l' ? parsed.lyricSize : 'm',
      eqGains,
      eqPreset:
        typeof parsed.eqPreset === 'string' && EQ_PRESETS.some((p) => p.id === parsed.eqPreset)
          ? parsed.eqPreset
          : 'custom',
      // Default OFF: the compressor alters dynamics/transients on every
      // track. Users who want consistent volume can opt in; fidelity is
      // the right default for a music app.
       normalizeLoudness: parsed.normalizeLoudness === true,
       studioMasterUpscaler: parsed.studioMasterUpscaler !== false,
       spatialAudio: parsed.spatialAudio === true,
       crystalClarity: parsed.crystalClarity === true,
       showMandala: parsed.showMandala !== false,
       beatReactiveColors: parsed.beatReactiveColors !== false,
       mandalaIntensity: typeof parsed.mandalaIntensity === 'number' ? Math.max(0.5, Math.min(2.0, parsed.mandalaIntensity)) : 1.0,
       mandalaSpeed: typeof parsed.mandalaSpeed === 'number' ? Math.max(0.2, Math.min(3.0, parsed.mandalaSpeed)) : 1.0,
       mandalaColorMode: typeof parsed.mandalaColorMode === 'string' ? parsed.mandalaColorMode : 'golden',
       crossfadeSec,
      lang: parsed.lang === 'ta' ? 'ta' : 'en',
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName.slice(0, 40) : '',
      favoriteMoods: Array.isArray(parsed.favoriteMoods)
        ? parsed.favoriteMoods.filter((m): m is string => typeof m === 'string').slice(0, 8)
        : [],
      favoriteComposers: Array.isArray(parsed.favoriteComposers)
        ? parsed.favoriteComposers.filter((c): c is string => typeof c === 'string').slice(0, 12)
        : [],
      selectedLanguages: Array.isArray(parsed.selectedLanguages) && parsed.selectedLanguages.length > 0
        ? parsed.selectedLanguages.filter((l): l is string => typeof l === 'string')
        : ['tamil'],
      isOnboarded: parsed.isOnboarded === true,
    };
  } catch {
    return fallback;
  }
}

function saveSettings(s: PersistedSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Private mode
  }
}

  function snapshot(get: () => SettingsState): PersistedSettings {
    const s = get();
    return {
      audioQuality: s.audioQuality,
      hiFi: s.hiFi,
      autoplayNext: s.autoplayNext,
    karaokeAutoscroll: s.karaokeAutoscroll,
    accent: s.accent,
    glow: s.glow,
    lyricSize: s.lyricSize,
    eqGains: [...s.eqGains],
    eqPreset: s.eqPreset,
    normalizeLoudness: s.normalizeLoudness,
    studioMasterUpscaler: s.studioMasterUpscaler,
    spatialAudio: s.spatialAudio,
    crystalClarity: s.crystalClarity,
    showMandala: s.showMandala,
    beatReactiveColors: s.beatReactiveColors,
    mandalaIntensity: s.mandalaIntensity,
    mandalaSpeed: s.mandalaSpeed,
    mandalaColorMode: s.mandalaColorMode,
    crossfadeSec: s.crossfadeSec,
    lang: s.lang,
    displayName: s.displayName,
    favoriteMoods: [...s.favoriteMoods],
    favoriteComposers: [...s.favoriteComposers],
    selectedLanguages: [...s.selectedLanguages],
    isOnboarded: s.isOnboarded,
  };
}

interface SettingsState extends PersistedSettings {
  setAudioQuality: (q: AudioQualityPref) => void;
  setHiFi: (on: boolean) => void;
  setAutoplayNext: (on: boolean) => void;
  setKaraokeAutoscroll: (on: boolean) => void;
  setAccent: (a: AccentId) => void;
  setGlow: (on: boolean) => void;
  setLyricSize: (s: LyricSize) => void;
  setEqBand: (index: number, db: number) => void;
  setEqPreset: (id: string) => void;
  resetEq: () => void;
  setNormalizeLoudness: (on: boolean) => void;
  setStudioMasterUpscaler: (on: boolean) => void;
  setCrossfadeSec: (sec: number) => void;
  setShowMandala: (on: boolean) => void;
  setBeatReactiveColors: (on: boolean) => void;
  setMandalaIntensity: (v: number) => void;
  setMandalaSpeed: (v: number) => void;
  setMandalaColorMode: (m: string) => void;
  setLang: (lang: Lang) => void;
  setDisplayName: (name: string) => void;
  toggleFavoriteMood: (id: string) => void;
  toggleFavoriteComposer: (name: string) => void;
  addFavoriteComposer: (name: string) => void;
  toggleSelectedLanguage: (langId: string) => void;
  completeOnboarding: () => void;
  clearKaraokeOffsets: () => number;
  localUsageBytes: () => number;
}

const DATA_KEYS = [
  'aura-liked-ids',
  'aura-playlists',
  'aura-recently-played',
  'aura-settings',
  'aura-offline-tracks',
  'aura-queue-persist',
  'aura-volume',
  'aura-shared-links',
  'aura-search-history',
  'aura-search-cache',
  'aura-notifications',
];

export function clearAppData(): string[] {
  const removed: string[] = [];
  try {
    for (const key of DATA_KEYS) {
      if (localStorage.getItem(key) !== null) {
        localStorage.removeItem(key);
        removed.push(key);
      }
    }
    const offsetKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('karaoke-offset::')) offsetKeys.push(k);
    }
    for (const k of offsetKeys) {
      localStorage.removeItem(k);
      removed.push(k);
    }
  } catch {
    // Storage unavailable
  }
  return removed;
}

let eqSaveTimer: ReturnType<typeof setTimeout> | undefined;

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...loadSettings(),

  setAudioQuality: (audioQuality) => {
    set({ audioQuality });
    saveSettings(snapshot(get));
  },

  setHiFi: (hiFi) => {
    set({ hiFi });
    saveSettings(snapshot(get));
  },

  setAutoplayNext: (autoplayNext) => {
    set({ autoplayNext });
    saveSettings(snapshot(get));
  },

  setKaraokeAutoscroll: (karaokeAutoscroll) => {
    set({ karaokeAutoscroll });
    saveSettings(snapshot(get));
  },

  setAccent: (accent) => {
    set({ accent });
    saveSettings(snapshot(get));
  },

  setGlow: (glow) => {
    set({ glow });
    saveSettings(snapshot(get));
  },

  setLyricSize: (lyricSize) => {
    set({ lyricSize });
    saveSettings(snapshot(get));
  },

  setEqBand: (index, db) => {
    if (!Number.isInteger(index) || index < 0 || index >= get().eqGains.length) return;
    const eqGains = [...get().eqGains];
    eqGains[index] = clampDb(db);
    set({ eqGains, eqPreset: 'custom' });
    // Throttle localStorage writes during rapid slider drags — the store
    // state is already updated; persistence can lag by 250ms.
    clearTimeout(eqSaveTimer);
    eqSaveTimer = setTimeout(() => saveSettings(snapshot(get)), 250);
  },

  setEqPreset: (id) => {
    const preset = eqPresetById(id);
    set({ eqGains: [...preset.gains], eqPreset: preset.id });
    saveSettings(snapshot(get));
  },

  resetEq: () => {
    set({ eqGains: new Array(10).fill(0), eqPreset: 'flat' });
    saveSettings(snapshot(get));
  },

  setNormalizeLoudness: (normalizeLoudness) => {
    set({ normalizeLoudness });
    saveSettings(snapshot(get));
    applyEqGains();
  },

  setStudioMasterUpscaler: (studioMasterUpscaler: boolean) => {
    set({ studioMasterUpscaler });
    saveSettings(snapshot(get));
    applyEqGains();
  },

  setCrossfadeSec: (sec) => {
    const crossfadeSec = Math.max(0, Math.min(6, Math.round(sec)));
    set({ crossfadeSec });
    saveSettings(snapshot(get));
  },

  setShowMandala: (showMandala) => {
    set({ showMandala });
    saveSettings(snapshot(get));
  },

  setBeatReactiveColors: (beatReactiveColors) => {
    set({ beatReactiveColors });
    saveSettings(snapshot(get));
  },

  setMandalaIntensity: (mandalaIntensity) => {
    set({ mandalaIntensity: Math.max(0.5, Math.min(2.0, mandalaIntensity)) });
    saveSettings(snapshot(get));
  },

  setMandalaSpeed: (mandalaSpeed) => {
    set({ mandalaSpeed: Math.max(0.2, Math.min(3.0, mandalaSpeed)) });
    saveSettings(snapshot(get));
  },

  setMandalaColorMode: (mandalaColorMode) => {
    set({ mandalaColorMode });
    saveSettings(snapshot(get));
  },

  setLang: (lang) => {
    set({ lang });
    saveSettings(snapshot(get));
    try {
      document.documentElement.lang = lang === 'ta' ? 'ta' : 'en';
    } catch {
      // non-DOM environment
    }
  },

  setDisplayName: (name) => {
    const displayName = (name || '').trim().slice(0, 40);
    set({ displayName });
    saveSettings(snapshot(get));
  },

  toggleFavoriteMood: (id) => {
    const has = get().favoriteMoods.includes(id);
    const favoriteMoods = has
      ? get().favoriteMoods.filter((m) => m !== id)
      : [...get().favoriteMoods, id].slice(0, 8);
    set({ favoriteMoods });
    saveSettings(snapshot(get));
  },

  toggleFavoriteComposer: (name) => {
    const cleaned = (name || '').trim().slice(0, 60);
    if (!cleaned) return;
    const exists = get().favoriteComposers.some((c) => c.toLowerCase() === cleaned.toLowerCase());
    const favoriteComposers = exists
      ? get().favoriteComposers.filter((c) => c.toLowerCase() !== cleaned.toLowerCase())
      : [...get().favoriteComposers, cleaned].slice(0, 12);
    set({ favoriteComposers });
    saveSettings(snapshot(get));
  },

  addFavoriteComposer: (name) => {
    const cleaned = (name || '').trim().slice(0, 60);
    if (!cleaned) return;
    const exists = get().favoriteComposers.some((c) => c.toLowerCase() === cleaned.toLowerCase());
    if (exists) return;
    const favoriteComposers = [...get().favoriteComposers, cleaned].slice(0, 12);
    set({ favoriteComposers });
    saveSettings(snapshot(get));
  },

  toggleSelectedLanguage: (langId) => {
    const has = get().selectedLanguages.includes(langId);
    let selectedLanguages = has
      ? get().selectedLanguages.filter((l) => l !== langId)
      : [...get().selectedLanguages, langId];
    if (selectedLanguages.length === 0) {
      selectedLanguages = ['tamil'];
    }
    set({ selectedLanguages });
    saveSettings(snapshot(get));
  },

  completeOnboarding: () => {
    set({ isOnboarded: true });
    saveSettings(snapshot(get));
  },

  clearKaraokeOffsets: () => {
    let count = 0;
    try {
      const doomed: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('karaoke-offset::')) doomed.push(k);
      }
      for (const k of doomed) localStorage.removeItem(k);
      count = doomed.length;
    } catch {
      count = 0;
    }
    return count;
  },

  localUsageBytes: () => {
    let bytes = 0;
    try {
      const keys = [...DATA_KEYS, SETTINGS_KEY, 'aura-volume'];
      for (const k of keys) bytes += (localStorage.getItem(k) || '').length * 2;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('karaoke-offset::')) {
          bytes += (k.length + (localStorage.getItem(k) || '').length) * 2;
        }
      }
    } catch {
      bytes = 0;
    }
    return bytes;
  },
}));
