import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ListMusic, Trash2, ChevronDown, ChevronUp, ListPlus, ListEnd } from 'lucide-react';
import { Song, usePlayerStore } from '../../hooks/usePlayerStore';
import { useNavStore } from '../../hooks/useNavStore';
import { coverFor } from '../../utils/artwork';
import { useT } from '../../i18n/useT';
import { ArtworkImage } from '../ui/ArtworkImage';
import { formatArtist } from '../../utils/format';

interface QueueDrawerProps {
  queue: Song[];
  currentSongId?: string;
  onPlay: (song: Song) => void;
  onClose: () => void;
}

export const QueueDrawer: React.FC<QueueDrawerProps> = ({
  queue,
  currentSongId,
  onPlay,
  onClose,
}) => {
  const t = useT();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      className="modal-backdrop fixed inset-0 z-[110] flex justify-end bg-black/75 backdrop-blur-[12px]"
    >
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t('player_up_next')}
        className="w-full max-w-sm h-full bg-[#121212] border-l border-white/10 p-6 overflow-y-auto shadow-2xl"
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <ListMusic className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold text-primary tracking-tight">
              {t('player_up_next')}
              {queue.length > 0 && (
                <span className="ml-2 text-xs font-semibold text-secondary">
                  {queue.length}
                </span>
              )}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {queue.length > 1 && (
              <button
                onClick={() => usePlayerStore.getState().clearQueue()}
                title={t('player_clear_queue')}
                aria-label={t('player_clear_queue')}
                className="p-1.5 rounded-full text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={onClose}
              aria-label={t('player_close_queue')}
              className="modal-close-btn p-1.5 rounded-full text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {queue.length === 0 ? (
          <div className="text-center py-10 space-y-2">
            <p className="text-sm font-medium text-zinc-200">{t('player_queue_empty')}</p>
            <p className="text-xs text-zinc-500">
              {t('player_queue_empty_hint')}
            </p>
          </div>
        ) : (
          <ul className="space-y-1">
            {queue.map((song) => {
              const isCurrent = song.id === currentSongId;
              const isExpanded = expandedId === song.id;
              return (
                <li
                  key={song.id}
                  className={`relative group/row flex items-center gap-1 p-1 rounded-xl transition-colors ${
                    isCurrent
                      ? 'bg-white/10 border border-white/10'
                      : 'hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <button
                    onClick={() => {
                      onPlay(song);
                      onClose();
                    }}
                    aria-label={`Play ${song.title}`}
                    className="flex-1 min-w-0 flex items-center gap-3 p-1 rounded-lg text-left"
                  >
                    <ArtworkImage
                      src={coverFor(song)}
                      alt={song.title}
                      className="w-11 h-11 rounded-lg"
                      iconSize="w-4 h-4"
                    />
                    <span className="flex-1 min-w-0">
                      <span
                        className={`block text-sm font-medium truncate ${
                          isCurrent ? 'text-primary' : 'text-zinc-100'
                        }`}
                      >
                        {song.title}
                      </span>
                      {song.auto && !isCurrent && (
                        <span className="block text-[10px] text-zinc-500 truncate">
                          <span className="inline-block px-1.5 py-px mr-1 rounded bg-primary/15 text-primary font-semibold">{t('queue_auto')}</span>
                          {song.reason || t('queue_suggested')}
                        </span>
                      )}
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          useNavStore.getState().openArtist(song.artist);
                          onClose();
                        }}
                        className="block max-w-full text-left text-xs text-zinc-400 truncate hover:text-primary hover:underline transition-colors cursor-pointer"
                      >
                        {formatArtist(song.artist)}
                      </span>
                    </span>
                    {isCurrent && (
                      <span className="flex-shrink-0 flex items-end gap-[3px] h-4 pr-1" aria-hidden>
                        <span className="w-[3px] h-full bg-primary rounded-full animate-pulse" />
                        <span className="w-[3px] h-2/3 bg-primary rounded-full animate-pulse" />
                        <span className="w-[3px] h-1/3 bg-primary rounded-full animate-pulse" />
                      </span>
                    )}
                  </button>
                  {!isCurrent && (
                    <div className="flex-shrink-0 flex items-center gap-0.5">
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : song.id)}
                        title={isExpanded ? 'Hide actions' : 'Queue actions'}
                        aria-label={isExpanded ? 'Hide actions' : 'Queue actions'}
                        aria-expanded={isExpanded}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/10 transition-all"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() => usePlayerStore.getState().removeFromQueue(song.id)}
                        title={t('queue_remove', { name: song.title })}
                        aria-label={t('queue_remove', { name: song.title })}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/10 transition-all"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <AnimatePresence>
                    {isExpanded && !isCurrent && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="absolute left-0 right-0 mt-11 ml-11 z-10 bg-[#1a1a1a] border border-white/10 rounded-xl overflow-hidden shadow-xl"
                      >
                        <button
                          onClick={() => {
                            usePlayerStore.getState().playNext(song);
                            setExpandedId(null);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-zinc-200 hover:bg-white/10 transition-colors"
                        >
                          <ListPlus className="w-4 h-4 text-primary" />
                          {t('queue_play_next')}
                        </button>
                        <button
                          onClick={() => {
                            usePlayerStore.getState().addToQueue(song);
                            setExpandedId(null);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-zinc-200 hover:bg-white/10 transition-colors"
                        >
                          <ListEnd className="w-4 h-4 text-primary" />
                          {t('queue_add_to_end')}
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        )}
      </motion.aside>
    </motion.div>
  );
};
