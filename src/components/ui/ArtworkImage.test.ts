import { describe, expect, it } from 'vitest';
import { advanceStage, stageForSrc } from './ArtworkImage';

describe('stageForSrc', () => {
  it('starts remote sources at the optimized proxy rung', () => {
    expect(stageForSrc('https://c.saavncdn.com/art.jpg')).toBe('optimized');
    expect(stageForSrc('http://example.com/art.jpg')).toBe('optimized');
    expect(stageForSrc('HTTPS://EXAMPLE.COM/ART.JPG')).toBe('optimized');
  });

  it('starts local/proxied sources straight at the direct rung', () => {
    expect(stageForSrc('/api/v1/tracks/artwork?url=abc')).toBe('direct');
    expect(stageForSrc('/cover.jpg')).toBe('direct');
  });

  it('treats missing sources as no-image (direct -> placeholder)', () => {
    expect(stageForSrc('')).toBe('direct');
    expect(stageForSrc(undefined)).toBe('direct');
  });
});

describe('advanceStage', () => {
  it('walks optimized -> direct -> error', () => {
    expect(advanceStage('optimized')).toBe('direct');
    expect(advanceStage('direct')).toBe('error');
  });

  it('latches at error instead of cycling forever', () => {
    expect(advanceStage('error')).toBe('error');
  });

  it('reaches the placeholder after exactly two failures from a remote src', () => {
    let stage = stageForSrc('https://cdn.example.com/art.jpg');
    stage = advanceStage(stage); // optimized rung failed
    expect(stage).toBe('direct');
    stage = advanceStage(stage); // direct rung failed
    expect(stage).toBe('error'); // placeholder + optional Retry button
  });

  it('a retry restarts the chain from the source', () => {
    let stage = stageForSrc('https://cdn.example.com/art.jpg');
    stage = advanceStage(advanceStage(stage));
    expect(stage).toBe('error');
    stage = stageForSrc('https://cdn.example.com/art.jpg'); // retry resets
    expect(stage).toBe('optimized');
  });
});
