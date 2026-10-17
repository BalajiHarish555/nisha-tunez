import { describe, expect, it } from 'vitest';
import { TAMIL_STARTER_PACK } from './starterPack';

// Telugu, Devanagari/Hindi, Malayalam, Kannada Unicode blocks.
const NON_TAMIL_SCRIPTS = /[\u0C00-\u0C7F\u0900-\u097F\u0D00-\u0D7F\u0C80-\u0CFF]/;
const BANNED_WORDS = ['telugu', 'hindi', 'malayalam', 'kannada', 'tollywood'];

describe('Tamil starter pack', () => {
  it('holds a dozen playable picks with title, artist and movie', () => {
    expect(TAMIL_STARTER_PACK.length).toBeGreaterThanOrEqual(10);
    expect(TAMIL_STARTER_PACK.length).toBeLessThanOrEqual(15);
    for (const p of TAMIL_STARTER_PACK) {
      expect(p.title.trim().length).toBeGreaterThan(0);
      expect(p.artist.trim().length).toBeGreaterThan(0);
      expect(p.movie.trim().length).toBeGreaterThan(0);
    }
  });

  it('has no duplicate titles', () => {
    const keys = TAMIL_STARTER_PACK.map((p) =>
      p.title.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim(),
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('stays Tamil-only: no other-language scripts or keywords', () => {
    for (const p of TAMIL_STARTER_PACK) {
      const text = `${p.title} ${p.artist} ${p.movie}`;
      expect(NON_TAMIL_SCRIPTS.test(text)).toBe(false);
      const lower = text.toLowerCase();
      for (const w of BANNED_WORDS) {
        expect(lower.includes(w)).toBe(false);
      }
    }
  });
});
