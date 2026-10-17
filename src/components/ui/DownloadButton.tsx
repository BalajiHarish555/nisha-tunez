import React, { useState } from 'react';
import { Check, Download, Loader2 } from 'lucide-react';
import { useLibraryStore } from '../../hooks/useLibraryStore';
import { reportHistorySignal, resolveDownloadUrls, Song } from '../../hooks/usePlayerStore';
import { toast } from '../../hooks/useToastStore';
import { useT } from '../../i18n/useT';

/**
 * Per-song offline download with live progress. Idle shows a download
 * icon, downloading shows % (or a spinner when the total is unknown),
 * saved shows a check that removes the download on tap.
 */
export const DownloadButton: React.FC<{ song: Song; className?: string }> = ({
  song,
  className = '',
}) => {
  const t = useT();
  const saved = useLibraryStore((s) => s.offlineTracks.some((tr) => tr.id === song.id));
  const progress = useLibraryStore((s) => s.offlineProgress[song.id]);
  const [busy, setBusy] = useState(false);
  const downloading = progress !== undefined || busy;

  const downloadNow = async (lib: ReturnType<typeof useLibraryStore.getState>) => {
    setBusy(true);
    try {
      const resolved = await resolveDownloadUrls(song);
      if (!resolved) {
        toast(t('player_offline_noresolve'));
        return;
      }
      const res = await lib.saveOffline(song, resolved.url, undefined, resolved.proxyUrl);
      if (res === 'saved') {
        toast(t('player_offline_saved_msg'));
        // "Keep this track" is a strong taste signal — tell the engine.
        reportHistorySignal('save', song);
      } else toast(t('player_offline_fail'));
    } finally {
      setBusy(false);
    }
  };

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (downloading) return;
    const lib = useLibraryStore.getState();
    if (lib.isOffline(song.id)) {
      // The tick only means "listed". If the browser evicted the bytes,
      // re-download instead of pointlessly removing the entry.
      const intact = await lib.verifyOffline(song.id);
      if (intact) {
        await lib.removeOffline(song.id);
        toast(t('player_offline_removed'));
        return;
      }
      await lib.removeOffline(song.id);
      await downloadNow(lib);
      return;
    }
    await downloadNow(lib);
  };

  if (saved) {
    return (
      <button
        onClick={handleClick}
        title={t('player_offline_saved')}
        aria-label={t('player_offline_saved')}
        className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-primary hover:scale-105 transition-transform ${className}`}
      >
        <Check className="w-4 h-4" />
      </button>
    );
  }

  if (downloading) {
    const pct = typeof progress === 'number' && progress >= 0 ? progress : null;
    return (
      <span
        className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-secondary ${className}`}
        role="progressbar"
        aria-label={t('player_offline_saving')}
        aria-valuenow={pct ?? undefined}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {pct === null ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <span className="text-[10px] font-mono font-semibold">{pct}%</span>
        )}
      </span>
    );
  }

  return (
    <button
      onClick={handleClick}
      title={t('player_offline_save')}
      aria-label={t('player_offline_save')}
      className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-zinc-400 hover:text-white hover:bg-white/10 transition-all ${className}`}
    >
      <Download className="w-4 h-4" />
    </button>
  );
};
