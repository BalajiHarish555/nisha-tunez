import { describe, expect, it } from 'vitest';
import {
  COMPRESSOR_OFF,
  COMPRESSOR_ON,
  EQ_BAND_COUNT,
  EQ_FREQS,
  EQ_PRESETS,
  HIGH_PASS_FREQ,
  HIGH_PASS_Q,
  clampDb,
  eqGainsEqual,
  eqPresetById,
  formatFreq,
  migrateLegacyEq,
  sanitizeEqGains,
} from './dsp';

describe('10-band EQ helpers', () => {
  it('defines 10 ascending bands from 31Hz to 16kHz', () => {
    expect(EQ_BAND_COUNT).toBe(10);
    expect(EQ_FREQS).toHaveLength(10);
    expect(EQ_FREQS[0]).toBe(31);
    expect(EQ_FREQS[EQ_FREQS.length - 1]).toBe(16000);
    expect([...EQ_FREQS].sort((a, b) => a - b)).toEqual(EQ_FREQS);
  });

  it('ships valid presets: 10 clamped gains each', () => {
    expect(EQ_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const p of EQ_PRESETS) {
      expect(p.gains).toHaveLength(10);
      expect(p.gains.every((g) => g >= -12 && g <= 12)).toBe(true);
    }
    expect(eqPresetById('flat').gains.every((g) => g === 0)).toBe(true);
    expect(eqPresetById('nope').id).toBe('flat');
  });

  it('clamps and rounds dB steps', () => {
    expect(clampDb(99)).toBe(12);
    expect(clampDb(-99)).toBe(-12);
    expect(clampDb(3.3)).toBe(3.5);
    expect(clampDb('junk')).toBe(0);
  });

  it('defines a sub-audible highpass at the chain head', () => {
    // 30Hz cuts rumble/hiss below the music band without touching program material.
    expect(HIGH_PASS_FREQ).toBe(30);
    // Butterworth Q (0.707) gives a flat passband with no resonant bump.
    expect(HIGH_PASS_Q).toBeCloseTo(0.707, 3);
  });

  it('sanitizes unknown input to 10 bands', () => {
    expect(sanitizeEqGains(null)).toHaveLength(10);
    expect(sanitizeEqGains([1, 2])).toHaveLength(10);
    expect(sanitizeEqGains([1, 2])[2]).toBe(0);
    expect(sanitizeEqGains(new Array(14).fill(5))).toHaveLength(10);
  });

  it('migrates legacy 3-band settings across low/mid/high zones', () => {
    const out = migrateLegacyEq(6, -2, 3);
    expect(out).toHaveLength(10);
    expect(out.slice(0, 3).every((v) => v === 6)).toBe(true);
    expect(out.slice(3, 7).every((v) => v === -2)).toBe(true);
    expect(out.slice(7).every((v) => v === 3)).toBe(true);
    expect(eqGainsEqual(out, [...out])).toBe(true);
    expect(eqGainsEqual(out, new Array(10).fill(0))).toBe(false);
  });

  it('keeps the leveling compressor gentle and the bypass neutral', () => {
    expect(COMPRESSOR_ON.ratio).toBeGreaterThan(1);
    expect(COMPRESSOR_ON.threshold).toBeLessThan(0);
    expect(COMPRESSOR_OFF.ratio).toBe(1);
    expect(COMPRESSOR_OFF.threshold).toBe(0);
  });

  it('formats band labels compactly', () => {
    expect(formatFreq(31)).toBe('31');
    expect(formatFreq(1000)).toBe('1k');
    expect(formatFreq(16000)).toBe('16k');
  });
});
