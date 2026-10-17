import { describe, expect, it } from 'vitest';
import { classifyPlayback, historyPayload } from './playHistory';
import type { Song } from '../hooks/usePlayerStore';

const song = (over: Partial<Song> = {}): Song => ({
  id: 'dQw4w9WgXcQ',
  title: 'Song',
  artist: 'Artist',
  albumArt: '',
  ...over,
});

describe('classifyPlayback', () => {
  it('calls near-the-end listens complete', () => {
    expect(classifyPlayback(197, 200)).toBe('complete'); // last3s
    expect(classifyPlayback(180, 200)).toBe('complete'); //90%
    expect(classifyPlayback(170, 200)).toBe('complete'); // exactly85%
  });

  it('calls early abandonments skips', () => {
    expect(classifyPlayback(4, 200)).toBe('skip'); //2% + under15s
    expect(classifyPlayback(10, 300)).toBe('skip');
    expect(classifyPlayback(20, 200)).toBe('partial'); //10% but past15s
    expect(classifyPlayback(60, 1000)).toBe('partial'); //6% but past15s
  });

  it('treats unknown positions as neutral partials, never skips', () => {
    expect(classifyPlayback(0, 200)).toBe('partial'); // cast / no timeupdate
    expect(classifyPlayback(0, 0)).toBe('partial'); // no duration at all
    expect(classifyPlayback(100, 200)).toBe('partial'); // mid-listen
  });
});

describe('historyPayload', () => {
  it('builds a snapshot body with metadata and correct flags', () => {
    const p = historyPayload(
      song({ language: 'Tamil', era: '1990s', mood: ['chill', 'calm'], source: 'YouTube Music' }),
      'complete',
      198.4,
      202.6,
    );
    expect(p).toMatchObject({
      trackId: 'dQw4w9WgXcQ',
      title: 'Song',
      artist: 'Artist',
      language: 'Tamil',
      era: '1990s',
      mood: 'chill',
      source: 'YouTube Music',
      position: 198,
      duration: 203,
      completed: true,
      eventType: 'complete',
    });
  });

  it('marks skips and plays as not completed and clamps junk', () => {
    const skip = historyPayload(song(), 'skip', 2.7, -10);
    expect(skip.completed).toBe(false);
    expect(skip.duration).toBe(0);
    expect(skip.position).toBe(3);

    const play = historyPayload(song({ mood: 'string-mood-legacy' as any }), 'play', 0, 180);
    expect(play.eventType).toBe('play');
    expect(play.mood).toBe('string-mood-legacy');
    expect(play.completed).toBe(false);

    const replay = historyPayload(song(), 'replay', 0, 180);
    expect(replay.eventType).toBe('replay');
    expect(replay.completed).toBe(false);
  });

  it('supports intent signals: save and artist_view are never "completed"', () => {
    const save = historyPayload(song(), 'save', 0, 203);
    expect(save.eventType).toBe('save');
    expect(save.completed).toBe(false);
    expect(save.trackId).toBe(song().id);
    expect(save.title).toBe(song().title);

    const view = historyPayload(
      { id: 'artist-view:ar-rahman', title: 'Artist profile: A.R. Rahman', artist: 'A.R. Rahman' } as any,
      'artist_view',
      0,
      0,
    );
    expect(view.eventType).toBe('artist_view');
    expect(view.completed).toBe(false);
    expect(view.trackId).toBe('artist-view:ar-rahman');
    expect(view.artist).toBe('A.R. Rahman');
  });
});
