import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, RotateCcw, Play, Pause, ChevronDown } from 'lucide-react';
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

export function parseLRC(synced: string): KaraokeLine[] | null {
  if (!synced) return null;
  let offset = 0;
  const offsetMatch = synced.match(/\[offset:\s*([+-]?\d+)\]/i);
  if (offsetMatch) offset = parseInt(offsetMatch[1], 10) / 1000;

  const lines: KaraokeLine[] = [];
  for (const raw of synced.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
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

const KaraokeActiveLine: React.FC<{ line: KaraokeLine; now: number }> = ({ line, now }) => {
  const baseClass =
    'lyric-line text-xl md:text-2xl font-bold tracking-wide whitespace-pre-wrap transition-all px-4';
  const litStyle = { lineHeight: 1.75, color: '#ffffff', textShadow: '0 0 10px rgba(255,255,255,0.35)' };

  if (line.words.length > 1) {
    return (
      <p className={baseClass} style={{ lineHeight: 1.75 }}>
        {line.words.map((w, i) => (
          <span
            key={`${w.time}-${i}`}
            className="transition-colors duration-200"
            style={
              now >= w.time
                ? { color: '#ffffff', textShadow: '0 0 10px rgba(255,255,255,0.35)' }
                : { color: 'rgba(161,161,170,0.85)' }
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
  const setProgress = usePlayerStore((s) => s.setProgress);
  const autoscroll = useSettingsStore((s) => s.karaokeAutoscroll);
  const containerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<Array<HTMLDivElement | null>>([]);

  const [offset, setOffset] = useState(() => loadOffset(storageKey));
  const [showSync, setShowSync] = useState(false);
  const [isManualScrolling, setIsManualScrolling] = useState(false);
  const isProgrammaticScroll = useRef(false);

  useEffect(() => {
    setOffset(loadOffset(storageKey));
    setIsManualScrolling(false);
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(`karaoke-offset::${storageKey}`, String(offset));
    } catch {}
  }, [offset, storageKey]);

  const now = currentTime + offset;

  let activeIndex = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= now + 0.15) activeIndex = i;
  }

  useEffect(() => {
    if (!autoscroll || isManualScrolling) return;
    const container = containerRef.current;
    const el = lineRefs.current[activeIndex];
    if (container && el) {
      isProgrammaticScroll.current = true;
      container.scrollTo({
        top: el.offsetTop - container.clientHeight * 0.38 + el.clientHeight / 2,
        behavior: 'smooth',
      });
      setTimeout(() => {
        isProgrammaticScroll.current = false;
      }, 400);
    }
  }, [activeIndex, autoscroll, isManualScrolling]);

  const handleUserInteraction = () => {
    if (isProgrammaticScroll.current) return;
    setIsManualScrolling(true);
  };

  const resumeSync = () => {
    setIsManualScrolling(false);
  };

  const wordSync = useMemo(() => lines.some((l) => l.words.length > 1), [lines]);

  return (
    <div className="h-full flex flex-col min-h-0 relative">
      {/* Top Header with Sync Toggle */}
      <div className="flex-shrink-0 pb-2 flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="text-[11px] font-bold tracking-[0.2em] text-zinc-400">
            {wordSync ? t('lyrics_synced_word') : t('lyrics_synced_line')}
          </span>
        </div>

        <button
          onClick={() => setShowSync(!showSync)}
          className={`p-1.5 rounded-lg border transition-all flex items-center gap-1.5 text-xs relative ${
            showSync || offset !== 0 ? 'bg-emerald-500/25 border-emerald-500/50 text-emerald-300' : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
          }`}
          title="Timing Sync Offset"
        >
          <Clock className="w-3.5 h-3.5" />
          {offset !== 0 && <span className="font-mono text-[10px]">{offset > 0 ? `+${offset.toFixed(1)}` : offset.toFixed(1)}s</span>}
          {offset !== 0 && !showSync && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full animate-pulse shadow-md" />
          )}
        </button>
      </div>

      {/* Collapsible Sync Bar */}
      {showSync && (
        <div className="flex-shrink-0 mb-3 p-3 bg-zinc-900/90 backdrop-blur-md rounded-xl border border-white/10 flex items-center justify-center gap-3 animate-fadeIn">
          <span className="text-xs text-zinc-400">Sync Offset:</span>
          <div className="flex items-center gap-1 text-xs">
            <button
              onClick={() => setOffset((o) => Math.max(-10, +(o - 0.5).toFixed(2)))}
              className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 hover:bg-white/10 text-zinc-200 transition-colors"
            >
              −0.5s
            </button>
            <span className="min-w-12 text-center font-mono text-white font-semibold">
              {offset > 0 ? `+${offset.toFixed(1)}` : offset.toFixed(1)}s
            </span>
            <button
              onClick={() => setOffset((o) => Math.min(10, +(o + 0.5).toFixed(2)))}
              className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 hover:bg-white/10 text-zinc-200 transition-colors"
            >
              +0.5s
            </button>
            {offset !== 0 && (
              <button
                onClick={() => setOffset(0)}
                title="Reset Sync"
                className="p-1 rounded-md text-zinc-400 hover:text-white transition-colors ml-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Lyrics Scroll Container */}
      <div
        ref={containerRef}
        onWheel={handleUserInteraction}
        onTouchStart={handleUserInteraction}
        className="lyrics-modal-content lyrics-scroll-container flex-1 overflow-y-auto space-y-6 px-4 py-8 mt-1 min-h-0 relative select-none [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-transparent hover:[&::-webkit-scrollbar-thumb]:bg-white/25 [&::-webkit-scrollbar-thumb]:rounded-full transition-colors"
      >
        {lines.map((line, i) => {
          const isActive = i === activeIndex;
          const distance = Math.abs(i - activeIndex);
          // Progressive opacity & blur for inactive lines
          const opacity = distance === 0 ? 1 : distance === 1 ? 0.65 : distance === 2 ? 0.45 : 0.25;
          const blurVal = distance === 0 ? 0 : distance === 1 ? 0.2 : distance === 0 ? 0 : 0.5;

          return (
            <div
              key={`${line.time}-${i}`}
              ref={(el) => {
                lineRefs.current[i] = el;
              }}
              onClick={() => {
                setProgress(line.time);
                setIsManualScrolling(false);
              }}
              className="text-center transition-all duration-300 cursor-pointer group py-1.5 px-2"
              style={{
                opacity,
                filter: blurVal ? `blur(${blurVal}px)` : 'none',
                transform: isActive ? 'scale(1.02)' : 'scale(1)',
              }}
            >
              {isActive ? (
                <div className="lyric-line lyrics-line active group-hover:brightness-125 transition-all">
                  <KaraokeActiveLine line={line} now={now} />
                </div>
              ) : (
                <p className="lyric-line lyrics-line font-medium tracking-wide whitespace-pre-wrap text-lg md:text-xl text-zinc-300 group-hover:text-white transition-colors leading-[1.75]">
                  {line.text}
                </p>
              )}
            </div>
          );
        })}
        <div className="h-96" />
      </div>

      {/* Resume Sync Floating Pill */}
      {isManualScrolling && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-20">
          <button
            onClick={resumeSync}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-black font-semibold text-xs rounded-full shadow-2xl flex items-center gap-2 backdrop-blur-md transition-transform hover:scale-105"
          >
            <span>Resume Auto-Scroll</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
