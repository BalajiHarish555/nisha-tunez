import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePlayerStore } from '../../hooks/usePlayerStore';
import { useSettingsStore } from '../../hooks/useSettingsStore';
import { useT } from '../../i18n/useT';

export interface KaraokeWord {
  time: number;
  text: string;
}

export interface KaraokeLine {
  time: number;
  text: string;
  words: KaraokeWord[];
}

function toSeconds(min: string, sec: string, frac?: string): number {
  const base = parseInt(min, 10) * 60 + parseInt(sec, 10);
  if (!frac) return base;
  return base + parseInt(frac, 10) / (frac.length === 3 ? 1000 : 100);
}

const LINE_TAG = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const WORD_TAG = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;

function parseWords(text: string, lineTime: number): KaraokeWord[] {
  const words: KaraokeWord[] = [];
  let lastTime = lineTime;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  WORD_TAG.lastIndex = 0;
  while ((match = WORD_TAG.exec(text)) !== null) {
    const chunk = text.slice(lastIndex, match.index).trim();
    if (chunk) words.push({ time: lastTime, text: chunk });
    lastTime = toSeconds(match[1], match[2], match[3]);
    lastIndex = match.index + match[0].length;
  }
  const tail = text.slice(lastIndex).trim();
  if (tail) words.push({ time: lastTime, text: tail });
  return words;
}

/**
 * Parse LRC (line-level) and enhanced-LRC (inline <mm:ss.xx> word tags).
 * Returns null when there aren't enough timed lines for a karaoke view —
 * callers fall back to the plain lyrics list.
 */
export function parseLRC(synced: string): KaraokeLine[] | null {
  if (!synced) return null;
  let offset = 0;
  const offsetMatch = synced.match(/\[offset:\s*([+-]?\d+)\]/i);
  if (offsetMatch) offset = parseInt(offsetMatch[1], 10) / 1000;

  const lines: KaraokeLine[] = [];
  for (const raw of synced.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    // Skip metadata tags like [ti:...], [ar:...], [length:...]
    if (/^\[[a-z]+\s*:/i.test(line) && !/^\[\d/.test(line)) continue;
    LINE_TAG.lastIndex = 0;
    const tags = [...line.matchAll(LINE_TAG)];
    if (tags.length === 0) continue;
    const textWithWords = line.replace(LINE_TAG, '').trim();
    const cleanText = textWithWords.replace(WORD_TAG, '').replace(/\s+/g, ' ').trim();
    if (!cleanText) continue;
    for (const tag of tags) {
      const time = toSeconds(tag[1], tag[2], tag[3]) + offset;
      lines.push({ time, text: cleanText, words: parseWords(textWithWords, time) });
    }
  }
  lines.sort((a, b) => a.time - b.time);
  return lines.length >= 3 ? lines : null;
}

/** Active line: word-by-word when the source carries word timestamps
 *  (exact), otherwise the whole line lights at once (line-by-line). No
 *  interpolated letter fill — it reads as laggy and confuses timing. */
const KaraokeActiveLine: React.FC<{ line: KaraokeLine; now: number }> = ({ line, now }) => {
  const baseClass =
    'lyric-line text-xl md:text-2xl font-bold tracking-wide whitespace-pre-wrap transition-all';
  const litStyle = { lineHeight: 1.8, color: '#ffffff', textShadow: '0 0 14px rgba(255,255,255,0.45)' };

  if (line.words.length > 1) {
    return (
      <p className={baseClass} style={{ lineHeight: 1.8 }}>
        {line.words.map((w, i) => (
          <span
            key={`${w.time}-${i}`}
            className="transition-colors duration-200"
            style={
              now >= w.time
                ? { color: '#ffffff', textShadow: '0 0 14px rgba(255,255,255,0.45)' }
                : { color: 'rgba(113,113,122,0.85)' }
            }
          >
            {w.text}
            {i < line.words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </p>
    );
  }

  return (
    <p className={baseClass} style={litStyle}>
      {line.text}
    </p>
  );
};

function loadOffset(key: string): number {
  try {
    const raw = localStorage.getItem(`karaoke-offset::${key}`);
    const v = raw === null ? 0 : parseFloat(raw);
    return Number.isFinite(v) ? Math.max(-10, Math.min(10, v)) : 0;
  } catch {
    return 0;
  }
}

export const KaraokeLyrics: React.FC<{ lines: KaraokeLine[]; storageKey: string }> = ({
  lines,
  storageKey,
}) => {
  const t = useT();
  const currentTime = usePlayerStore((s) => s.currentTime);
  const autoscroll = useSettingsStore((s) => s.karaokeAutoscroll);
  const containerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Per-song calibration. The LRC is timed to a reference recording while
  // the streamed audio (album cut vs. video version) can start seconds
  // earlier/later — a fixed global guess can't cover that, so the listener
  // nudges it once per song and it sticks (localStorage).
  const [offset, setOffset] = useState(() => loadOffset(storageKey));
  useEffect(() => {
    setOffset(loadOffset(storageKey));
  }, [storageKey]);
  useEffect(() => {
    try {
      localStorage.setItem(`karaoke-offset::${storageKey}`, String(offset));
    } catch {
      // Private mode etc. — calibration just won't persist.
    }
  }, [offset, storageKey]);

  // Effective playback position for lyric timing.
  const now = currentTime + offset;

  let activeIndex = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= now + 0.15) activeIndex = i;
  }

  const [pinnedIndex, setPinnedIndex] = useState(0);
  useEffect(() => {
    setPinnedIndex(activeIndex);
  }, [activeIndex]);

  useEffect(() => {
    if (!autoscroll) return;
    const container = containerRef.current;
    const el = lineRefs.current[pinnedIndex];
    if (container && el) {
      container.scrollTo({
        top: el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2,
        behavior: 'smooth',
      });
    }
  }, [pinnedIndex, autoscroll]);

  const wordSync = useMemo(() => lines.some((l) => l.words.length > 1), [lines]);

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex-shrink-0 pb-3 flex items-center justify-center gap-2 flex-wrap">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-60" />
          <span className="karaoke-sync-dot relative inline-flex rounded-full h-2 w-2 bg-primary" />
        </span>
        <span className="text-[11px] font-bold tracking-[0.2em] text-zinc-400">
          {wordSync ? t('lyrics_synced_word') : t('lyrics_synced_line')}
        </span>
        <span className="inline-flex items-center gap-1 ml-2 text-[11px] text-zinc-500">
          <button
            onClick={() => setOffset((o) => Math.max(-10, +(o - 0.5).toFixed(2)))}
            title={t('lyrics_too_early')}
            className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 hover:bg-white/10 hover:text-zinc-200 transition-colors"
          >
            −0.5s
          </button>
          <span className="min-w-10 text-center font-mono text-zinc-300">
            {offset > 0 ? `+${offset.toFixed(1)}` : offset.toFixed(1)}s
          </span>
          <button
            onClick={() => setOffset((o) => Math.min(10, +(o + 0.5).toFixed(2)))}
            title={t('lyrics_too_late')}
            className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 hover:bg-white/10 hover:text-zinc-200 transition-colors"
          >
            +0.5s
          </button>
          {offset !== 0 && (
            <button
              onClick={() => setOffset(0)}
              title={t('lyrics_reset_sync')}
              className="px-2 py-0.5 rounded-md text-zinc-500 hover:text-zinc-200 transition-colors"
            >
              {t('settings_reset')}
            </button>
          )}
        </span>
      </div>
      <div ref={containerRef} className="lyrics-modal-content lyrics-scroll-container flex-1 overflow-y-auto space-y-5 px-2 py-6 mt-3 min-h-0">
        {lines.map((line, i) => {
          const isActive = i === pinnedIndex;
          const isPast = i < pinnedIndex;
          return (
            <div
              key={`${line.time}-${i}`}
              ref={(el) => {
                lineRefs.current[i] = el;
              }}
              className={`text-center transition-all duration-300 ${
                isActive ? 'opacity-100 scale-[1.02]' : isPast ? 'opacity-45' : 'opacity-60'
              }`}
            >
              {isActive ? (
                <div className="lyric-line lyrics-line active">
                  <KaraokeActiveLine line={line} now={now} />
                </div>
              ) : (
                <p className="lyric-line lyrics-line font-medium tracking-wide whitespace-pre-wrap">
                  {line.text}
                </p>
              )}
            </div>
          );
        })}
        <div className="h-24" />
      </div>
    </div>
  );
};
