import { describe, it, expect } from 'vitest';
import { transliterate, hasTamil, romanizeLrc } from './transliterate';

describe('hasTamil', () => {
  it('detects Tamil script', () => {
    expect(hasTamil('காதல்')).toBe(true);
    expect(hasTamil('Track 2 — காதல்')).toBe(true);
  });
  it('rejects pure Latin text', () => {
    expect(hasTamil('hello')).toBe(false);
    expect(hasTamil('')).toBe(false);
  });
});

describe('transliterate', () => {
  it('handles independent vowels', () => {
    expect(transliterate('அஆஇஈஉஊஎஏஐஒஓஔ')).toBe(
      ['a', 'aa', 'i', 'ii', 'u', 'uu', 'e', 'ee', 'ai', 'o', 'oo', 'au'].join(''),
    );
  });
  it('adds the inherent a to bare consonants', () => {
    expect(transliterate('க')).toBe('ka');
    expect(transliterate('மரம்')).toBe('maram');
  });
  it('applies vowel signs', () => {
    expect(transliterate('கா')).toBe('kaa');
    expect(transliterate('கி')).toBe('ki');
    expect(transliterate('கீ')).toBe('kii');
    expect(transliterate('கு')).toBe('ku');
    expect(transliterate('கூ')).toBe('kuu');
    expect(transliterate('கெ')).toBe('ke');
    expect(transliterate('கே')).toBe('kee');
    expect(transliterate('கை')).toBe('kai');
    expect(transliterate('கொ')).toBe('ko');
    expect(transliterate('கோ')).toBe('koo');
    expect(transliterate('கௌ')).toBe('kau');
  });
  it('kills the inherent a at a pulli', () => {
    expect(transliterate('க்')).toBe('k');
    expect(transliterate('அக்கா')).toBe('akkaa');
  });
  it('romanizes real song words', () => {
    expect(transliterate('கண்ணே கலைமானே')).toBe('kannee kalaimaanee');
    expect(transliterate('யாழ் இசை')).toBe('yaazh isai');
    expect(transliterate('மாலை தென்றல்')).toBe('maalai thenral');
    expect(transliterate('காலை மெல்லிசை')).toBe('kaalai mellisai');
    expect(transliterate('இரவு தாலாட்டு')).toBe('iravu thaalaattu');
    expect(transliterate('குத்து')).toBe('kuththu');
    expect(transliterate('சங்கம்')).toBe('sangkam');
  });
  it('passes Latin text, digits and punctuation through', () => {
    expect(transliterate('Track 2 — காதல்!')).toBe('Track 2 — kaathal!');
    expect(transliterate('')).toBe('');
  });
  it('maps Tamil digits', () => {
    expect(transliterate('௧௨௩')).toBe('123');
  });
});

describe('romanizeLrc', () => {
  it('preserves line and word tags byte-for-byte', () => {
    const lrc = '[00:12.34]கண்ணே <00:13.00>கலைமானே\n[00:15.00]மாலை';
    expect(romanizeLrc(lrc)).toBe('[00:12.34]kannee <00:13.00>kalaimaanee\n[00:15.00]maalai');
  });
  it('leaves tag-only lines untouched', () => {
    expect(romanizeLrc('[ar:Artist]\n[offset:+500]')).toBe('[ar:Artist]\n[offset:+500]');
  });
});
