/**
 * Search filters (Phase 4): Raga / Era / Style chips for the Search page.
 *
 * Filters are transparent query builders — tapping a chip rewrites the
 * visible query and re-searches, so results stay explainable and the
 * existing cache/history machinery keeps working unchanged.
 */

export interface RagaFilter {
  id: string;
  label: string;
  tamil: string;
}

export const RAGA_FILTERS: RagaFilter[] = [
  { id: 'hamsadhwani', label: 'Hamsadhwani', tamil: 'ஹம்சத்வனி' },
  { id: 'mohanam', label: 'Mohanam', tamil: 'மோகனம்' },
  { id: 'kalyani', label: 'Kalyani', tamil: 'கல்யாணி' },
  { id: 'shankarabharanam', label: 'Shankarabharanam', tamil: 'சங்கராபரணம்' },
  { id: 'bhairavi', label: 'Bhairavi', tamil: 'பைரவி' },
  { id: 'hindolam', label: 'Hindolam', tamil: 'ஹிந்தோளம்' },
  { id: 'revathi', label: 'Revathi', tamil: 'ரேவதி' },
  { id: 'arabhi', label: 'Arabhi', tamil: 'ஆரபி' },
];

export interface EraFilter {
  id: string;
  label: string;
}

export const ERA_FILTERS: EraFilter[] = [
  { id: '60s', label: '60s' },
  { id: '70s', label: '70s' },
  { id: '80s', label: '80s' },
  { id: '90s', label: '90s' },
  { id: '2000s', label: '2000s' },
  { id: '2010s-plus', label: '2010s+' },
];

export interface StyleFilter {
  id: string;
  label: string;
  /** Appended to the current query (toggle). */
  suffix: string;
}

export const STYLE_FILTERS: StyleFilter[] = [
  { id: 'unplugged', label: 'Unplugged', suffix: 'unplugged' },
  { id: 'live', label: 'Live', suffix: 'live' },
  { id: 'remix', label: 'Remix', suffix: 'remix' },
  { id: 'cover', label: 'Cover', suffix: 'cover' },
  { id: 'lofi', label: 'LoFi', suffix: 'lofi' },
  { id: '8d', label: '8D', suffix: '8d audio' },
];

/** Full query for a raga chip, e.g. 'Mohanam raga tamil songs'. */
export function ragaQuery(label: string): string {
  return `${label} raga tamil songs`;
}

/** Full query for an era chip, e.g. '80s tamil hits'. */
export function eraQuery(label: string): string {
  return `${label} tamil hits`;
}

/**
 * Toggle a style suffix on the current query text. Returns the new query
 * (empty string when toggling off leaves nothing behind).
 */
export function toggleStyleSuffix(query: string, suffix: string): string {
  const q = query.trim();
  const low = q.toLowerCase();
  const suf = suffix.toLowerCase();
  if (low === suf || low.endsWith(` ${suf}`)) {
    return q.slice(0, q.length - suffix.length).trim();
  }
  return q ? `${q} ${suffix}` : suffix;
}

/** Which raga chip (if any) the current query text came from. */
export function activeRagaId(query: string): string | null {
  const low = query.trim().toLowerCase();
  const hit = RAGA_FILTERS.find(
    (f) => low === f.label.toLowerCase() || low.startsWith(`${f.label.toLowerCase()} `),
  );
  return hit ? hit.id : null;
}

/** Which era chip (if any) the current query text came from. */
export function activeEraId(query: string): string | null {
  const low = query.trim().toLowerCase();
  const hit = ERA_FILTERS.find(
    (f) => low === f.label.toLowerCase() || low.startsWith(`${f.label.toLowerCase()} `),
  );
  return hit ? hit.id : null;
}
