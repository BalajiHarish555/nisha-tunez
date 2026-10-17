import { describe, expect, it } from 'vitest';
import { STRINGS } from './strings';

describe('i18n dictionaries', () => {
  it('en and ta carry exactly the same keys', () => {
    const enKeys = Object.keys(STRINGS.en).sort();
    const taKeys = Object.keys(STRINGS.ta).sort();
    expect(taKeys).toEqual(enKeys);
  });

  it('has no empty translations', () => {
    for (const [lang, dict] of Object.entries(STRINGS)) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim().length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('uses only placeholders that English defines', () => {
    // Tamil may drop unneeded ones (e.g. {s} plurals), but must never
    // invent a placeholder no caller supplies.
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(STRINGS.en) as Array<keyof typeof STRINGS.en>) {
      const allowed = new Set(vars(STRINGS.en[key]));
      for (const v of vars(STRINGS.ta[key])) {
        expect(allowed.has(v), `${key} uses {${v}}`).toBe(true);
      }
    }
  });
});
