import { describe, it, expect, vi } from 'vitest';
import { AUTO_MIXES, autoMixById, generateAutoMix, AutoMixDef } from './automix';

const hit = (id: string, title = `Title ${id}`) => ({
  id,
  title,
  artists: ['Artist'],
  thumbnail: `https://img/${id}.jpg`,
  source: 'YouTube Music',
});

const DEF: AutoMixDef = {
  id: 'test',
  name: 'Test',
  tamilName: 'சோதனை',
  blurb: '',
  queries: ['q1', 'q2', 'q3'],
  gradient: '',
  glow: '',
};

describe('AUTO_MIXES', () => {
  it('ships Tamil-named mixes with multiple queries each', () => {
    expect(AUTO_MIXES.length).toBeGreaterThanOrEqual(4);
    for (const m of AUTO_MIXES) {
      expect(m.tamilName.trim().length).toBeGreaterThan(0);
      expect(m.queries.length).toBeGreaterThanOrEqual(3);
    }
    expect(autoMixById('kuthu-night')?.tamilName).toBe('குத்து இரவு');
    expect(autoMixById('nope')).toBeUndefined();
  });
});

describe('generateAutoMix', () => {
  it('assembles top hits per query into songs', async () => {
    const search = vi.fn(async (q: string) => [hit(`${q}-1`), hit(`${q}-2`)]);
    const { songs, searched } = await generateAutoMix(DEF, search, { perQuery: 2 });
    expect(searched).toBe(3);
    expect(songs).toHaveLength(6);
    expect(songs[0]).toMatchObject({ id: 'q1-1', title: 'Title q1-1', artist: 'Artist' });
  });

  it('dedupes by id and respects maxSongs', async () => {
    const search = vi.fn(async () => [hit('same'), hit('same'), hit('other')]);
    const { songs } = await generateAutoMix(DEF, search, { perQuery: 3, maxSongs: 2 });
    expect(songs.map((s) => s.id)).toEqual(['same', 'other']);
  });

  it('skips hits without id/title and tolerates search failures', async () => {
    const search = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce([{ nope: true }, hit('ok')])
      .mockResolvedValueOnce([]);
    const { songs, searched } = await generateAutoMix(DEF, search);
    expect(searched).toBe(3);
    expect(songs.map((s) => s.id)).toEqual(['ok']);
  });

  it('reports progress per query', async () => {
    const seen: Array<[number, number]> = [];
    await generateAutoMix(DEF, async () => [], {
      onProgress: (done, total) => seen.push([done, total]),
    });
    expect(seen).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });
});
