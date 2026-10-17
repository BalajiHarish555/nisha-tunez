import { describe, expect, it } from 'vitest';
import {
  ReelFeedItem,
  activeWindow,
  availabilityMeta,
  chunkEvents,
  feedSongs,
  nextSeed,
  pushReelEvent,
  reelItemToSong,
  shouldCelebrateDiscovery,
} from './reels';

function item(over: Partial<ReelFeedItem> = {}): ReelFeedItem {
  return {
    feedId: 'f_x',
    id: 'AAAAAAAAAAA',
    title: 'Song',
    artist: 'Artist',
    albumArt: 'https://img/a.jpg',
    duration: 180,
    provider: 'youtube',
    availability: 'playable',
    score: 4,
    reasons: ['Chill mood'],
    ...over,
  };
}

describe('reels helpers', () => {
  it('maps a feed item to the player Song shape', () => {
    const song = reelItemToSong(item());
    expect(song).toMatchObject({
      id: 'AAAAAAAAAAA',
      title: 'Song',
      artist: 'Artist',
      album: 'Reels',
      albumArt: 'https://img/a.jpg',
      duration: 180,
      source: 'Reels',
    });
    expect(reelItemToSong(item({ albumArt: undefined })).albumArt).toBe('');
  });

  it('queues only playable/preview items for playback', () => {
    const songs = feedSongs([
      item({ id: 'aaaaaaaaaaa', availability: 'playable' }),
      item({ id: 'bbbbbbbbbbb', availability: 'preview_only' }),
      item({ id: 'ccccccccccc', availability: 'external_only' }),
      item({ id: 'ddddddddddd', availability: 'unavailable' }),
    ]);
    expect(songs.map((s) => s.id)).toEqual(['aaaaaaaaaaa', 'bbbbbbbbbbb']);
  });

  it('mounts only the active index plus neighbours', () => {
    expect(activeWindow(0, 10, 1)).toEqual([0, 1]);
    expect(activeWindow(5, 10, 1)).toEqual([4, 5, 6]);
    expect(activeWindow(9, 10, 1)).toEqual([8, 9]);
    expect(activeWindow(5, 10, 2)).toEqual([3, 4, 5, 6, 7]);
    expect(activeWindow(-1, 10)).toEqual([]);
    expect(activeWindow(0, 0)).toEqual([]);
  });

  it('maps availability to honest playability + badge keys', () => {
    expect(availabilityMeta('playable')).toEqual({ canPlay: true, badgeKey: '' });
    expect(availabilityMeta('preview_only')).toEqual({ canPlay: true, badgeKey: 'reels_badge_preview' });
    expect(availabilityMeta('external_only')).toEqual({ canPlay: false, badgeKey: 'reels_badge_external' });
    expect(availabilityMeta('unavailable')).toEqual({ canPlay: false, badgeKey: 'reels_badge_unavailable' });
  });

  it('caps the event queue, dropping the oldest', () => {
    let q: ReturnType<typeof pushReelEvent> = [];
    for (let i = 0; i < 45; i++) {
      q = pushReelEvent(q, { trackId: `t${i}`, eventType: 'impression' }, 40);
    }
    expect(q).toHaveLength(40);
    expect(q[0].trackId).toBe('t5');
    expect(q[39].trackId).toBe('t44');
  });

  it('chunks events into bounded batches', () => {
    const arr = Array.from({ length: 60 }, (_, i) => i);
    const chunks = chunkEvents(arr, 25);
    expect(chunks).toHaveLength(3);
    expect(chunks[0]).toHaveLength(25);
    expect(chunks[2]).toHaveLength(10);
    expect(chunkEvents([], 25)).toEqual([]);
    expect(chunkEvents([1, 2, 3], 0)).toEqual([[1, 2, 3]]); // size sanitized
  });

  it('produces a seed token', () => {
    const s = nextSeed();
    expect(s.length).toBeGreaterThanOrEqual(10);
    expect(s).toMatch(/^[A-Za-z0-9]+$/);
    expect(nextSeed()).not.toBe(s);
  });

  it('celebrates the discovery streak on every third gem', () => {
    expect(shouldCelebrateDiscovery(0)).toBe(false);
    expect(shouldCelebrateDiscovery(1)).toBe(false);
    expect(shouldCelebrateDiscovery(2)).toBe(false);
    expect(shouldCelebrateDiscovery(3)).toBe(true);
    expect(shouldCelebrateDiscovery(4)).toBe(false);
    expect(shouldCelebrateDiscovery(6)).toBe(true);
    expect(shouldCelebrateDiscovery(9)).toBe(true);
    // Invalid step or negative counts never fire.
    expect(shouldCelebrateDiscovery(3, 0)).toBe(false);
    expect(shouldCelebrateDiscovery(-3)).toBe(false);
    // Custom cadence works too.
    expect(shouldCelebrateDiscovery(2, 2)).toBe(true);
    expect(shouldCelebrateDiscovery(4, 2)).toBe(true);
    expect(shouldCelebrateDiscovery(3, 2)).toBe(false);
  });
});
