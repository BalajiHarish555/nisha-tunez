import { useEffect } from 'react';
import { usePlayerStore } from './usePlayerStore';
import { useNavStore } from './useNavStore';

/**
 * Desktop media shortcuts, wired app-wide:
 *   Space          play / pause
 *   ArrowUp/Down   volume +/-
 *   ArrowLeft/Right previous / next track
 *
 * Deliberate guards:
 *  - ignored while typing (inputs, textareas, contenteditable)
 *  - Space is left alone when a button/link is focused (native activation
 *    would otherwise double-fire the control)
 *  - navigation/volume keys only claim the event while a song is loaded, so
 *    a resting page keeps its normal keyboard scrolling.
 *  - on Reels, ArrowUp/Down belong to FEED navigation (the Reels handler
 *    advances/rewinds cards) — volume never steals those keys there.
 */
const isTypingTarget = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable === true;
};

const roundVol = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;

export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;

      const st = usePlayerStore.getState();

      if (e.code === 'Space') {
        if (e.repeat) return; // key-hold must not machine-gun toggle
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return;
        if (!st.currentSong) return;
        e.preventDefault();
        st.togglePlay();
        return;
      }

      if (!st.currentSong) return;
      const onReels = useNavStore.getState().page === 'reels';
      switch (e.key) {
        case 'ArrowUp':
          if (onReels) return;
          e.preventDefault();
          st.setVolume(roundVol(st.volume + 0.05));
          break;
        case 'ArrowDown':
          if (onReels) return;
          e.preventDefault();
          st.setVolume(roundVol(st.volume - 0.05));
          break;
        case 'ArrowRight':
          e.preventDefault();
          st.nextSong();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          st.prevSong();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
