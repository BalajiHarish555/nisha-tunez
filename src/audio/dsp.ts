/**
 * Shared DSP constants + pure helpers for the 10-band EQ and loudness
 * normalization. Kept free of DOM/Web Audio APIs so it stays unit-testable.
 */

export const EQ_FREQS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export const EQ_BAND_COUNT = EQ_FREQS.length;
export const EQ_MIN_DB = -12;
export const EQ_MAX_DB = 12;

/**
 * Fixed high-pass at the head of the playback chain. Lossy sources carry
 * sub-audible rumble/hiss (mic handling, vinyl transfer noise, encoder
 * residue) that phone speakers amplify into audible "background noise";
 * cutting below the music band removes it without touching program
 * material (music fundamentals live well above 30 Hz).
 */
export const HIGH_PASS_FREQ = 30;
export const HIGH_PASS_Q = 0.707;

export interface EqPreset {
  id: string;
  gains: number[];
}

const flat = (): number[] => new Array(EQ_BAND_COUNT).fill(0);

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', gains: flat() },
  { id: 'studio_master', gains: [2, 3, 2, 1, 0, 1, 2, 3, 3, 2] },
  { id: 'bass', gains: [7, 6, 5, 3, 1, 0, 0, 0, 0, 0] },
  { id: 'vocal', gains: [-1, 0, 1, 2, 4, 4, 3, 2, 1, 0] },
  { id: 'bright', gains: [-2, -1, 0, 0, 1, 1, 2, 3, 4, 5] },
  { id: 'warm', gains: [3, 3, 2, 2, 1, 0, 0, -1, -2, -2] },
];

export function eqPresetById(id: string): EqPreset {
  return EQ_PRESETS.find((p) => p.id === id) || EQ_PRESETS[0];
}

export function clampDb(v: unknown): number {
  const n = typeof v === 'number' ? v : parseFloat(v as string);
  if (!Number.isFinite(n)) return 0;
  return Math.max(EQ_MIN_DB, Math.min(EQ_MAX_DB, Math.round(n * 2) / 2));
}

/** Coerce unknown input into exactly 10 clamped band gains. */
export function sanitizeEqGains(v: unknown): number[] {
  if (!Array.isArray(v)) return flat();
  const out = v.slice(0, EQ_BAND_COUNT).map(clampDb);
  while (out.length < EQ_BAND_COUNT) out.push(0);
  return out;
}

/**
 * Upgrade path for the old 3-band setting: spread low over the bottom three
 * bands, mid over the middle four, high over the top three.
 */
export function migrateLegacyEq(low: unknown, mid: unknown, high: unknown): number[] {
  const l = clampDb(low);
  const m = clampDb(mid);
  const h = clampDb(high);
  return [l, l, l, m, m, m, m, h, h, h];
}

export function eqGainsEqual(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export interface CompressorSettings {
  threshold: number;
  knee: number;
  ratio: number;
  attack: number;
  release: number;
}

/** Gentle leveling: tames peaks across sources without audible pumping. */
export const COMPRESSOR_ON: CompressorSettings = {
  threshold: -14,
  knee: 30,
  ratio: 3.5,
  attack: 0.003,
  release: 0.2,
};

/** Acoustically neutral — the node stays wired, just does nothing. */
export const COMPRESSOR_OFF: CompressorSettings = {
  threshold: 0,
  knee: 0,
  ratio: 1,
  attack: 0.01,
  release: 0.25,
};

export function formatFreq(hz: number): string {
  return hz >= 1000 ? `${hz / 1000}k` : `${hz}`;
}
