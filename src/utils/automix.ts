/**
 * Thiruvizha auto-mix generator (Phase 3).
 *
 * Curated Tamil mix definitions (Pongal, Kuthu Night, ...) plus a pure
 * generator that turns them into playlists through any search function.
 * The search fn is injected so this stays unit-testable without network.
 */

import type { Song } from '../hooks/usePlayerStore';

export interface AutoMixDef {
  id: string;
  /** English display name, e.g. 'Pongal Feast'. */
  name: string;
  /** Tamil display name, e.g. 'பொங்கல் விருந்து'. */
  tamilName: string;
  blurb: string;
  /** Rotated per generate so repeat taps surface different tracks. */
  queries: string[];
  gradient: string;
  glow: string;
}

export const AUTO_MIXES: AutoMixDef[] = [
  {
    id: 'pongal',
    name: 'Pongal Feast',
    tamilName: 'பொங்கல் விருந்து',
    blurb: 'Folk drums and harvest joy for Thai Pongal mornings.',
    queries: [
      'pongal tamil folk songs',
      'thai pongal special tamil hits',
      'tamil village festival songs',
      'mattu pongal kuthu songs',
    ],
    gradient: 'linear-gradient(135deg, rgba(251,191,36,0.35), rgba(120,53,15,0.15))',
    glow: 'rgba(251,191,36,0.25)',
  },
  {
    id: 'deepavali',
    name: 'Deepavali Dhamaka',
    tamilName: 'தீபாவளி தமாக்கா',
    blurb: 'Crackers, sweets and chartbuster celebration energy.',
    queries: [
      'deepavali special tamil songs',
      'diwali celebration tamil hits',
      'tamil party dance songs',
      'festival dhamaka tamil songs',
    ],
    gradient: 'linear-gradient(135deg, rgba(244,114,182,0.35), rgba(124,45,18,0.15))',
    glow: 'rgba(244,114,182,0.25)',
  },
  {
    id: 'kuthu-night',
    name: 'Kuthu Night',
    tamilName: 'குத்து இரவு',
    blurb: 'Full-volume gaana and kuthu till the streetlights fade.',
    queries: [
      'tamil kuthu dance hits',
      'gaana tamil songs',
      'deva kuthu songs',
      'anirudh kuthu mass songs',
    ],
    gradient: 'linear-gradient(135deg, rgba(52,199,123,0.3), rgba(11,59,36,0.2))',
    glow: 'rgba(52,199,123,0.25)',
  },
  {
    id: 'monsoon',
    name: 'Monsoon Melodies',
    tamilName: 'மழைக்கால மெல்லிசை',
    blurb: 'Rain-on-window Raja melodies and unplugged calm.',
    queries: [
      'tamil rain songs melodies',
      'monsoon tamil acoustic hits',
      'ilaiyaraaja rain melodies',
      'tamil unplugged rainy day songs',
    ],
    gradient: 'linear-gradient(135deg, rgba(56,189,248,0.3), rgba(30,27,75,0.25))',
    glow: 'rgba(56,189,248,0.25)',
  },
  {
    id: 'morning-raga',
    name: 'Morning Raga',
    tamilName: 'காலை இராகம்',
    blurb: 'Sunrise ragas and soft Carnatic-touched beginnings.',
    queries: [
      'morning raga tamil songs',
      'tamil devotional morning melodies',
      'carnatic morning tamil hits',
      'peaceful tamil sunrise songs',
    ],
    gradient: 'linear-gradient(135deg, rgba(227,160,8,0.32), rgba(127,29,29,0.18))',
    glow: 'rgba(227,160,8,0.25)',
  },
  {
    id: 'retro-gold',
    name: 'Retro Gold',
    tamilName: 'பழைய பாடல் பொக்கிஷம்',
    blurb: 'MSV to KVM — the evergreen 70s and 80s vault.',
    queries: [
      'tamil retro evergreen hits',
      'msv kannadasan classic songs',
      '70s tamil melody hits',
      '80s ilaiyaraaja super hits',
    ],
    gradient: 'linear-gradient(135deg, rgba(245,197,24,0.3), rgba(20,16,10,0.3))',
    glow: 'rgba(245,197,24,0.22)',
  },
];

/** Search-compatible function: query in, raw catalog hits out. */
export type SearchFn = (query: string) => Promise<any[]>;

export interface AutoMixResult {
  songs: Song[];
  /** Queries actually searched (for progress + diagnostics). */
  searched: number;
}

function toSong(hit: any, fallbackArtist = ''): Song | null {
  if (!hit || typeof hit.id !== 'string' || typeof hit.title !== 'string') return null;
  const artist =
    typeof hit.artist === 'string' && hit.artist
      ? hit.artist
      : Array.isArray(hit.artists)
        ? hit.artists.filter((a: unknown) => typeof a === 'string').join(', ')
        : fallbackArtist;
  return {
    id: hit.id,
    title: hit.title,
    artist: artist || 'Unknown Artist',
    albumArt: hit.thumbnail || hit.albumArt || hit.artworkUrl || '',
    source: hit.source || 'YouTube Music',
  };
}

/**
 * Generate a playlist from a mix definition. Searches run in waves of 4
 * (the codebase's polite-concurrency idiom), top hits per query are kept,
 * and duplicates collapse by id. Deterministic given the search fn.
 */
export async function generateAutoMix(
  def: AutoMixDef,
  searchFn: SearchFn,
  opts: {
    perQuery?: number;
    maxSongs?: number;
    seen?: Set<string>;
    onProgress?: (done: number, total: number) => void;
  } = {},
): Promise<AutoMixResult> {
  const perQuery = Math.max(1, Math.min(10, opts.perQuery ?? 4));
  const maxSongs = Math.max(1, Math.min(60, opts.maxSongs ?? 24));
  const seen = opts.seen ?? new Set<string>();
  const songs: Song[] = [];
  const queries = def.queries;
  let searched = 0;

  for (let i = 0; i < queries.length && songs.length < maxSongs; i += 4) {
    const wave = queries.slice(i, i + 4);
    const resolved = await Promise.all(
      wave.map((q) =>
        searchFn(q).then(
          (data) => ({ q, data: Array.isArray(data) ? data : [] }),
          () => ({ q, data: [] as any[] }),
        ),
      ),
    );
    for (const { data } of resolved) {
      searched++;
      opts.onProgress?.(searched, queries.length);
      for (const hit of data.slice(0, perQuery)) {
        if (songs.length >= maxSongs) break;
        if (seen.has(hit?.id)) continue;
        const song = toSong(hit);
        if (!song) continue;
        seen.add(song.id);
        songs.push(song);
      }
    }
  }

  return { songs, searched };
}

export function autoMixById(id: string): AutoMixDef | undefined {
  return AUTO_MIXES.find((m) => m.id === id);
}
