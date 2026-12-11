import { describe, it, expect } from 'vitest';
import {
  RAGA_FILTERS,
  ERA_FILTERS,
  STYLE_FILTERS,
  ragaQuery,
  eraQuery,
  toggleStyleSuffix,
  activeRagaId,
  activeEraId,
} from './searchFilters';

describe('search filter catalogs', () => {
  it('ships Tamil-named ragas, eras and styles', () => {
    expect(RAGA_FILTERS.length).toBeGreaterThanOrEqual(6);
    for (const r of RAGA_FILTERS) {
      expect(r.tamil.trim().length).toBeGreaterThan(0);
    }
    expect(ERA_FILTERS.map((e) => e.id)).toContain('80s');
    expect(STYLE_FILTERS.map((s) => s.id)).toContain('unplugged');
  });
});

describe('query builders', () => {
  it('builds full raga and era queries', () => {
    expect(ragaQuery('Mohanam')).toBe('Mohanam raga tamil songs');
    expect(eraQuery('80s')).toBe('80s tamil hits');
  });

  it('toggles style suffixes on query text', () => {
    expect(toggleStyleSuffix('vaseegara', 'unplugged')).toBe('vaseegara unplugged');
    expect(toggleStyleSuffix('vaseegara unplugged', 'unplugged')).toBe('vaseegara');
    expect(toggleStyleSuffix('', 'live')).toBe('live');
    expect(toggleStyleSuffix('live', 'live')).toBe('');
  });

  it('detects the active chip from query text', () => {
    expect(activeRagaId('Mohanam raga tamil songs')).toBe('mohanam');
    expect(activeRagaId('vaseegara')).toBeNull();
    expect(activeEraId('80s tamil hits')).toBe('80s');
    expect(activeEraId('80salo')).toBeNull();
  });
});
