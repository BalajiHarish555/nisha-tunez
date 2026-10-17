import React, { useEffect, useMemo, useState } from 'react';
import { Play, Loader2, Link2Off, X, Plus } from 'lucide-react';
import { API_BASE_URL } from '../utils/api';
import { usePlayerStore, Song } from '../hooks/usePlayerStore';
import { useNavStore } from '../hooks/useNavStore';
import { ArtworkImage } from '../components/ui/ArtworkImage';
import { SongTableRow } from './Library';
import { toast } from '../hooks/useToastStore';
import { useT } from '../i18n/useT';

function readEditKey(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('edit');
  } catch {
    return null;
  }
}

interface SharedView {
  id: string;
  name: string;
  owner: string;
  tracks: Song[];
}

export const PublicPage = () => {
  const t = useT();
  const shareFocus = useNavStore((s) => s.shareFocus);
  const [view, setView] = useState<SharedView | null>(null);
  const [loading, setLoading] = useState(false);
  const [missing, setMissing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const playSong = usePlayerStore((s) => s.playSong);
  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const editKey = useMemo(readEditKey, [shareFocus]);
  const canEdit = !!editKey && !!view && !missing;
  const refreshSeq = React.useRef(0);

  useEffect(() => {
    setView(null);
    setPicked(new Set());
    setShowAdd(false);
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareFocus]);

  const refresh = async () => {
    if (!shareFocus) return;
    const focus = shareFocus;
    const seq = refreshSeq.current + 1;
    refreshSeq.current = seq;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/playlists/share/${encodeURIComponent(focus)}`);
      if (refreshSeq.current !== seq) return;
      if (!res.ok) {
        setMissing(true);
        setView(null);
        return;
      }
      const data = await res.json();
      if (refreshSeq.current !== seq) return;
      if (data?.error || !Array.isArray(data?.tracks)) setMissing(true);
      else {
        setView(data);
        setMissing(false);
      }
    } catch {
      if (refreshSeq.current !== seq) return;
      setMissing(true);
    } finally {
      if (refreshSeq.current === seq) setLoading(false);
    }
  };

  const pushTracks = async (tracks: Song[]) => {
    if (!shareFocus || !editKey) return false;
    setSaving(true);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(
        `${API_BASE_URL}/playlists/share/${encodeURIComponent(shareFocus)}/tracks`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ editKey, tracks }),
          signal: ctrl.signal,
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.error || !data?.updated) {
        toast(t('library_share_revoke'));
        return false;
      }
      return true;
    } catch {
      toast(t('library_share_publish_fail'));
      return false;
    } finally {
      clearTimeout(timer);
      setSaving(false);
    }
  };

  const handleRemove = async (trackId: string) => {
    if (!view) return;
    const next = view.tracks.filter((t) => t.id !== trackId);
    if (await pushTracks(next)) {
      setView({ ...view, tracks: next });
      toast(t('library_remove_from_playlist'));
    }
  };

  const handleAddPicked = async () => {
    if (!view || picked.size === 0) return;
    const chosen = recentlyPlayed.filter((s) => picked.has(s.id));
    const existing = new Set(view.tracks.map((t) => t.id));
    const added = chosen.filter((s) => !existing.has(s.id));
    const next = [...view.tracks, ...added];
    if (await pushTracks(next)) {
      setView({ ...view, tracks: next });
      setPicked(new Set());
      setShowAdd(false);
      toast(t('public_added', { n: added.length, s: added.length === 1 ? '' : 's' }));
    }
  };

  if (!shareFocus) {
    return (
      <div className="px-4 py-6 md:px-8 md:py-10 max-w-7xl mx-auto text-center py-24 space-y-3">
        <Link2Off className="w-12 h-12 mx-auto text-secondary/40" />
        <p className="text-secondary">{t('public_open_hint')}</p>
      </div>
    );
  }

  return (
    <div className="px-4 py-6 md:px-8 md:py-10 max-w-7xl mx-auto space-y-8">
      {loading ? (
        <div className="flex items-center justify-center py-24 gap-3 text-secondary">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">{t('public_loading')}</span>
        </div>
      ) : missing || !view ? (
        <div className="text-center py-24 space-y-3">
          <Link2Off className="w-12 h-12 mx-auto text-secondary/40" />
          <h1 className="text-2xl font-bold">{t('public_missing_title')}</h1>
          <p className="text-secondary text-sm">{t('public_missing_hint')}</p>
        </div>
      ) : (
        <>
          <header className="flex items-center gap-5">
            {view.tracks[0]?.albumArt ? (
              <ArtworkImage
                src={view.tracks[0].albumArt}
                alt={view.name}
                className="w-20 h-20 md:w-24 md:h-24 rounded-2xl flex-shrink-0"
                iconSize="w-8 h-8"
              />
            ) : (
              <div className="w-20 h-20 md:w-24 md:h-24 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center text-3xl font-bold text-primary flex-shrink-0">
                {view.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-secondary uppercase tracking-widest">
                {t('public_shared_by', { name: view.owner })}
                {canEdit && <span className="ml-2 text-primary">{t('public_can_edit')}</span>}
              </p>
              <h1 className="text-3xl md:text-4xl font-bold truncate">{view.name}</h1>
              <p className="text-sm text-secondary mt-1">
                {t('library_tracks_count', { n: view.tracks.length, s: view.tracks.length === 1 ? '' : 's' })}
              </p>
            </div>
            {view.tracks.length > 0 && (
              <button
                onClick={() => playSong(view.tracks[0], view.tracks)}
                className="flex items-center gap-2 px-5 py-3 bg-primary text-black rounded-full text-sm font-semibold hover:opacity-90 transition-opacity flex-shrink-0"
              >
                <Play className="w-4 h-4 fill-current" /> {t('public_play')}
              </button>
            )}
          </header>
          {view.tracks.length === 0 ? (
            <p className="text-sm text-secondary">{t('public_empty')}</p>
          ) : (
            <div className="space-y-2">
              {view.tracks.map((song) => (
                <div key={song.id} className="flex items-center gap-1">
                  <div className="flex-1 min-w-0">
                    <SongTableRow song={song} showLike queue={view.tracks} />
                  </div>
                  {canEdit && (
                    <button
                      onClick={() => handleRemove(song.id)}
                      disabled={saving}
                      title={`Remove ${song.title}`}
                      aria-label={t('queue_remove', { name: song.title })}
                      className="w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/10 transition-all disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {canEdit && (
            <div className="pt-2">
              <button
                onClick={() => setShowAdd((v) => !v)}
                className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-zinc-200 hover:bg-white/10 transition-all w-full justify-center"
              >
                <Plus className="w-4 h-4" />
                {showAdd ? t('lyrics_close') : t('public_add_recent')}
              </button>
              {showAdd && (
                <div className="mt-3 space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                  {recentlyPlayed.length === 0 && (
                    <p className="text-xs text-secondary px-1">
                      {t('public_play_first')}
                    </p>
                  )}
                  {recentlyPlayed.slice(0, 10).map((s) => {
                    const on = picked.has(s.id);
                    const already = view.tracks.some((t) => t.id === s.id);
                    return (
                      <button
                        key={s.id}
                        disabled={already}
                        onClick={() =>
                          setPicked((prev) => {
                            const next = new Set(prev);
                            if (next.has(s.id)) next.delete(s.id);
                            else next.add(s.id);
                            return next;
                          })
                        }
                        className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors disabled:opacity-40 ${
                          on ? 'bg-white/10 border border-white/20' : 'hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center text-[10px] ${
                            on ? 'bg-white text-black border-white' : 'border-white/30 text-transparent'
                          }`}
                        >
                          ✓
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-medium truncate">{s.title}</span>
                          <span className="block text-xs text-secondary truncate">{s.artist}</span>
                        </span>
                        {already && <span className="text-[11px] text-secondary flex-shrink-0">{t('public_added')}</span>}
                      </button>
                    );
                  })}
                  <button
                    onClick={handleAddPicked}
                    disabled={picked.size === 0 || saving}
                    className="w-full py-2.5 bg-white text-black rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-40"
                  >
                    {saving ? t('public_saving') : t('public_add_n', { n: picked.size, s: picked.size === 1 ? '' : 's' })}
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
