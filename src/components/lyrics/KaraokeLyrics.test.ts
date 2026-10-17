import { describe, expect, it } from 'vitest';
import { parseLRC } from './KaraokeLyrics';

const SIMPLE = `[ti:Bohemian Rhapsody]
[ar:Queen]
[00:00.42] Is this the real life?
[00:04.03] Is this just fantasy?
[00:07.58] Caught in a landside`;

const WORDS = `[00:01.00] <00:01.00>Hello <00:01.50>darkness
[00:05.00] Second line here
[00:09.00] Third line here`;

describe('parseLRC', () => {
  it('parses line timestamps and skips metadata', () => {
    const lines = parseLRC(SIMPLE);
    expect(lines).not.toBeNull();
    expect(lines!.length).toBe(3);
    expect(lines![0]).toMatchObject({ time: 0.42, text: 'Is this the real life?' });
    expect(lines![2].time).toBeCloseTo(7.58, 2);
  });

  it('parses inline word timestamps', () => {
    const lines = parseLRC(WORDS);
    expect(lines).not.toBeNull();
    expect(lines![0].words.map((w) => w.text)).toEqual(['Hello', 'darkness']);
    expect(lines![0].words[1].time).toBeCloseTo(1.5, 2);
    expect(lines![0].text).toBe('Hello darkness');
  });

  it('applies [offset] tags', () => {
    const lines = parseLRC(`[offset:+500]\n[00:01.00] A\n[00:02.00] B\n[00:03.00] C`);
    expect(lines![0].time).toBeCloseTo(1.5, 2);
  });

  it('returns null for untimed text or too few lines', () => {
    expect(parseLRC('just some text\nno timestamps')).toBeNull();
    expect(parseLRC('[00:01.00] Only\n[00:02.00] Two')).toBeNull();
    expect(parseLRC('')).toBeNull();
  });

  it('sorts out-of-order lines by time', () => {
    const lines = parseLRC('[00:03.00] C\n[00:01.00] A\n[00:02.00] B\n[00:04.00] D');
    expect(lines!.map((l) => l.text)).toEqual(['A', 'B', 'C', 'D']);
  });
});
