import { describe, expect, it } from 'vitest';
import { STRINGS } from './strings';
describe('dump', () => {
  it('counts', () => {
    const en = Object.keys(STRINGS.en), ta = Object.keys(STRINGS.ta);
    const missing = en.filter(k => !(k in STRINGS.ta));
    const homeMissing = missing.filter(k => /^(greet|home|moment|daypart|journey)/.test(k));
    console.log('EN=' + en.length + ' TA=' + ta.length + ' missing=' + missing.length);
    console.log('HOME_MISSING=' + homeMissing.join(','));
    expect(true).toBe(true);
  });
});
