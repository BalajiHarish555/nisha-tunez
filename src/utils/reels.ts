import type { Song } from '../hooks/usePlayerStore';

/**
 * Pure Reels helpers — types shared with the backend feed contract plus
 * rendering/queue logic kept out of the component so it stays unit-testable.
 */

export type ReelAvailability = 'playable' | 'preview_only' | 'external_only' | 'unavailable';

export type ReelProvider = 'saavn' | 'youtube' | 'catalog';

/** Feed slot family from the backend composition (60/25/15 buckets). */
export type ReelBucket = 'familiar' | 'similar' | 'discovery';

export interface ReelFeedItem {
  feedId: string;
  id: string;
  title: string;
  artist: string;
  albumArt?: string;
  duration?: number;
  source?: string;
  provider: ReelProvider;
  availability: ReelAvailability;
  score: number;
  reasons: string[];
  rank?: number;
  /** Provenance carried from the source — taste/history snapshots. */
  language?: string | null;
  era?: string | null;
  /** Which feed family this slot came from (absent on older responses). */
  bucket?: ReelBucket;
  /** True for unexpected gems — drives the badge + discovery streak. */
  discovery?: boolean;
}

export interface ReelFeedResponse {
  seed: string;
  mood: string | null;
  lang: string;
  /** False while a logged-in account has no taste/like/follow signals yet —
   *  the Reels header shows a "feed is still learning" hint. */
  personalized?: boolean;
  generatedAt: string;
  count: number;
  /** 1-based page index; absent on older responses (= page 1). */
  page?: number;
  /** Opaque server cursor for the next page; null/absent when exhausted. */
  nextCursor?: string | null;
  items: ReelFeedItem[];
}

/**
 * Merge a continuation page into the items already on screen. Identity is
 * the backend feedId (unique per generation); track `id` can legitimately
 * repeat across mood switches so it is never used as the dedupe key. When
 * the server repeats an id (e.g. a race across two page requests) the
 * first occurrence wins and the duplicate is dropped.
 */
export function appendFeedItems(
  existing: ReelFeedItem[],
  incoming: ReelFeedItem[],
): { items: ReelFeedItem[]; added: number } {
  const seen = new Set(existing.map((i) => i.feedId));
  const merged = [...existing];
  let added = 0;
  for (const item of incoming) {
    if (!item || !item.feedId || seen.has(item.feedId)) continue;
    seen.add(item.feedId);
    merged.push(item);
    added++;
  }
  return { items: merged, added };
}

export interface ReelQueuedEvent {
  trackId: string;
  eventType: string;
  feedId?: string;
  mood?: string;
  dwellMs?: number;
  /** Snapshots so history rows stay valid even for non-catalog ids. */
  title?: string;
  artist?: string;
  /** Whether this slot was an unexpected gem — steers session appetite. */
  discovery?: boolean;
}

/** Feed item → the player's Song shape (queue = the feed itself). */
export function reelItemToSong(item: ReelFeedItem, mood?: string | null): Song {
  return {
    id: item.id,
    title: item.title,
    artist: item.artist,
    album: 'Reels',
    albumArt: item.albumArt || '',
    duration: item.duration,
    source: item.source || 'Reels',
    language: item.language || undefined,
    era: item.era || undefined,
    // Feed-level mood rides on the song so history snapshots record the
    // shelf the user actually played in.
    mood: mood ? [mood] : undefined,
  };
}

/** Only playable/preview items enter the playback queue. */
export function feedSongs(items: ReelFeedItem[], mood?: string | null): Song[] {
  return items
    .filter((i) => i.availability === 'playable' || i.availability === 'preview_only')
    .map((i) => reelItemToSong(i, mood));
}

/**
 * Indices that may be mounted for a given active index: the active reel
 * plus `radius` neighbours on each side — everything else stays a cheap
 * placeholder so a long feed never mounts N full-screen sections.
 */
export function activeWindow(index: number, total: number, radius = 1): number[] {
  if (total <= 0 || index < 0) return [];
  const start = Math.max(0, index - radius);
  const end = Math.min(total - 1, index + radius);
  const out: number[] = [];
  for (let i = start; i <= end; i++) out.push(i);
  return out;
}

export function availabilityMeta(a: ReelAvailability): { canPlay: boolean; badgeKey: string } {
  switch (a) {
    case 'playable':
      return { canPlay: true, badgeKey: '' };
    case 'preview_only':
      return { canPlay: true, badgeKey: 'reels_badge_preview' };
    case 'external_only':
      return { canPlay: false, badgeKey: 'reels_badge_external' };
    case 'unavailable':
    default:
      return { canPlay: false, badgeKey: 'reels_badge_unavailable' };
  }
}

/** Append with a hard cap — analytics must never grow without bound. */
export function pushReelEvent(
  queue: ReelQueuedEvent[],
  event: ReelQueuedEvent,
  cap = 40,
): ReelQueuedEvent[] {
  const next = [...queue, event];
  return next.length > cap ? next.slice(next.length - cap) : next;
}

/**
 * Discovery streak: celebrate every time the user completes another
 * `every` distinct discoveries (3 by default — "you've unlocked3 fresh
 * gems this session").0 or a non-multiple never fires.
 */
export function shouldCelebrateDiscovery(
  distinctDiscoveryCount: number,
  every = 3,
): boolean {
  const step = Math.floor(every);
  if (step < 1) return false;
  const n = Math.floor(distinctDiscoveryCount);
  return n > 0 && n % step === 0;
}

export function chunkEvents<T>(arr: T[], size = 25): T[][] {
  if (arr.length === 0) return [];
  const n = Math.floor(size);
  if (!Number.isFinite(n) || n < 1) return [arr.slice()]; // sane fallback: one batch
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

/** Session seed: stable per mount (backend is deterministic given the seed). */
export function nextSeed(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    }
  } catch {
    // fall through
  }
  return Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
}
