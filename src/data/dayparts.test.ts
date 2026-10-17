import { describe, expect, it } from 'vitest';
import { DAYPARTS, getDaypart, getDaypartId } from './dayparts';

describe('dayparts', () => {
  it('covers all 24 hours with the four slots', () => {
    expect(DAYPARTS).toHaveLength(4);
    expect(getDaypartId(6)).toBe('morning');
    expect(getDaypartId(11)).toBe('morning');
    expect(getDaypartId(12)).toBe('afternoon');
    expect(getDaypartId(16)).toBe('afternoon');
    expect(getDaypartId(17)).toBe('evening');
    expect(getDaypartId(18)).toBe('evening');
    expect(getDaypartId(19)).toBe('night');
    expect(getDaypartId(20)).toBe('night');
    expect(getDaypartId(0)).toBe('night');
    expect(getDaypartId(4)).toBe('night');
    expect(getDaypartId(23)).toBe('night');
  });

  it('wraps out-of-range hours safely', () => {
    expect(getDaypartId(24).length).toBeGreaterThan(0);
    expect(getDaypartId(-1).length).toBeGreaterThan(0);
  });

  it('gives every slot three distinct queries, art and a gradient', () => {
    for (const d of DAYPARTS) {
      expect(d.queries).toHaveLength(3);
      expect(new Set(d.queries).size).toBe(3);
      expect(d.image.startsWith('https://')).toBe(true);
      expect(d.gradient.includes('linear-gradient')).toBe(true);
      expect(d.glow.length).toBeGreaterThan(0);
      // Queries stay Tamil-flavoured so the hero never drifts language.
      for (const q of d.queries) {
        expect(q.toLowerCase().includes('tamil')).toBe(true);
      }
    }
  });

  it('keeps the legacy moment contract (title/sub keys)', () => {
    const ids = DAYPARTS.map((d) => d.id);
    expect(ids).toEqual(['morning', 'afternoon', 'evening', 'night']);
    expect(getDaypart(9).titleKey).toBe('moment_morning_title');
    expect(getDaypart(15).subKey).toBe('moment_afternoon_sub');
  });
});
