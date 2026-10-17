/**
 * Pure listen-classification helpers for the history/taste pipeline.
 *
 * The player reports what ACTUALLY happened to a track:
 *  - 'complete'  → finished (or reached85% / last3s)
 *  - 'skip'      → abandoned almost immediately (seek past, gave up early)
 *  - 'play'      → listened partially (unknown position reports land here too)
 * and 'replay' when a previously completed track starts again.
 * The backend turns these into decayed taste weights (skip = negative).
 */

import type { Song } from '../hooks/usePlayerStore';

export type PlaybackOutcome = 'complete' | 'skip' | 'partial';

/**
 * Intent signals beyond listening itself: 'save' fires when a track is kept
 * for offline (strong "keep this" intent), 'artist_view' when an artist
 * profile opens (weak curiosity signal). The backend weights them like any
 * other history event (save strong+, artist_view slight+).
 */
export type HistoryEventType =
  | 'play'
  | 'complete'
  | 'skip'
  | 'replay'
  | 'save'
  | 'artist_view';

export function classifyPlayback(position: number, duration: number): PlaybackOutcome {
  if (!(duration > 0) || !(position >= 0)) return 'partial'; // unknown → neutral
  if (position >= duration - 3 || position / duration >= 0.85) return 'complete';
  // position0 means "never observed" (e.g. cast playback) — never a skip.
  if (position > 0 && position / duration < 0.15 && position < 15) return 'skip';
  return 'partial';
}

export interface HistoryEventPayload {
  trackId: string;
  title: string;
  artist: string;
  source?: string;
  language?: string;
  era?: string;
  mood?: string;
  position: number;
  duration: number;
  completed: boolean;
  eventType: HistoryEventType;
}

const clampInt = (v: unknown): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function historyPayload(
  song: Song,
  eventType: HistoryEventPayload['eventType'],
  position: number,
  duration: number,
): HistoryEventPayload {
  const moodRaw: unknown = song.mood;
  const mood = Array.isArray(moodRaw)
    ? typeof moodRaw[0] === 'string'
      ? (moodRaw[0] as string)
      : undefined
    : typeof moodRaw === 'string'
      ? moodRaw
      : undefined;
  return {
    trackId: song.id,
    title: song.title,
    artist: song.artist,
    source: song.source,
    language: song.language,
    era: song.era,
    mood,
    position: clampInt(position),
    duration: clampInt(duration),
    completed: eventType === 'complete',
    eventType,
  };
}
