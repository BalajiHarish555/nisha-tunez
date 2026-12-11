import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Plus,
  Heart,
  Download,
  FolderOpen,
  Trash2,
  X,
  Music,
  ArrowLeft,
  ListMusic,
  Share2,
} from 'lucide-react';
import { getLocalTracks, API_BASE_URL } from '../utils/api';
import { usePlayerStore, Song } from '../hooks/usePlayerStore';
import { useLibraryStore } from '../hooks/useLibraryStore';
import { useAuthStore } from '../hooks/useAuthStore';
import { useNavStore } from '../hooks/useNavStore';
import { useT } from '../i18n/useT';

const SHARE_LINKS_KEY = 'aura-shared-links';

export interface ShareLink {
  shareId: string;
  editKey?: string;
}

function loadSharedLinks(): Record<string, ShareLink> {
  try {
    const raw = localStorage.getItem(SHARE_LINKS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, ShareLink> = {};
    for (const [k, v] of Object.entries(parsed)) {
      // Migrate legacy plain-string entries.
      if (typeof v === 'string') out[k] = { shareId: v };
      else if (v && typeof (v as ShareLink).shareId === 'string') out[k] = v as ShareLink;
    }
    return out;
  } catch {
    return {};
  }
}
import { formatArtist } from '../utils/format';
import { ArtworkImage } from '../components/ui/ArtworkImage';
import { DownloadButton } from '../components/ui/DownloadButton';

const LIBRARY_TABS = ['Playlists', 'Songs', 'Albums', 'Artists', 'Local'] as const;
type LibraryTab = (typeof LIBRARY_TABS)[number];

function fmtDuration(s?: number): string {
  if (!s || isNaN(s)) return '';
  return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
}

function fmtSize(bytes: number): string {
  if (!bytes) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function LibraryTabs({
  activeTab,
  setActiveTab,
}: {
  activeTab: LibraryTab;
  setActiveTab: (t: LibraryTab) => void;
}) {
  const t = useT();
  const labels: Record<LibraryTab, string> = {
    Playlists: t('library_tab_playlists'),
    Songs: t('library_tab_songs'),
    Albums: t('library_tab_albums'),
    Artists: t('library_tab_artists'),
    Local: t('library_tab_local'),
  };
  return (
    <div className="library-tabs" role="tablist" aria-label="Library sections">
      {LIBRARY_TABS.map((tab) => (
        <button
          key={tab}
          role="tab"
          aria-selected={activeTab === tab}
          className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
          onClick={() => setActiveTab(tab)}
        >
          {labels[tab]}
        </button>
      ))}
    </div>
  );
}

export const SongTableRow: React.FC<{
  song: Song;
  duration?: string;
  showLike?: boolean;
  queue: Song[];
  refreshRelated?: boolean;
}> = ({ song, duration, showLike, queue, refreshRelated = false }) => {
  const t = useT();
  const playSong = usePlayerStore((s) => s.playSong);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const { toggleLike, isLiked } = useLibraryStore();
  const isCurrent = currentSong?.id === song.id;
  const liked = isLiked(song.id);
  return (
    <div className="track-list-item group">
      <div className="relative w-12 h-12 flex-shrink-0">
        <ArtworkImage
          src={song.albumArt}
          alt={song.title}
          className="w-12 h-12 rounded-lg"
          iconSize="w-5 h-5"
        />
        {showLike && (
          <button
            onClick={() => toggleLike(song.id)}
            aria-label={liked ? t('library_unlike_song', { name: song.title }) : t('library_like_song', { name: song.title })}
            title={liked ? t('player_unlike') : t('player_like')}
            className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black/70 border border-white/20 flex items-center justify-center hover:scale-110 transition-all"
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-primary text-primary' : 'text-zinc-300'}`} />
          </button>
        )}
      </div>
      <h3 className="font-semibold text-sm truncate overflow-hidden min-w-0">{song.title}</h3>
      <button
        onClick={(e) => {
          e.stopPropagation();
          useNavStore.getState().openArtist(song.artist);
        }}
        className="track-artist-col block max-w-full text-left text-xs text-secondary truncate overflow-hidden min-w-0 hover:text-primary hover:underline transition-colors"
      >
        {formatArtist(song.artist)}
      </button>
      <span className="track-duration-col text-xs text-secondary text-right font-mono">
        {duration || ''}
      </span>
      <button
          onClick={() => {
            if (isCurrent) togglePlay();
            else playSong(song, queue, refreshRelated);
          }}
        aria-label={isCurrent && isPlaying ? t('library_pause_song', { name: song.title }) : t('library_play_song', { name: song.title })}
        className="w-9 h-9 rounded-full bg-primary text-black flex items-center justify-center flex-shrink-0 justify-self-center transition-all hover:scale-105 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
      >
        {isCurrent && isPlaying ? (
          <span className="w-3 h-3 bg-black rounded-sm" />
        ) : (
          <Play className="w-4 h-4 fill-current ml-0.5" />
        )}
      </button>
      <DownloadButton song={song} className="justify-self-center md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100" />
    </div>
  );
};

export const LibraryPage = ({
  initialTab = 'Playlists',
  likedLocked = false,
}: {
  initialTab?: LibraryTab;
  likedLocked?: boolean;
} = {}) => {
  const [activeTab, setActiveTab] = useState<LibraryTab>(initialTab);
  const [tracks, setTracks] = useState<any[]>([]);
  const [likedOnly, setLikedOnly] = useState(likedLocked);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [openPlaylistId, setOpenPlaylistId] = useState<string | null>(null);
  const [showDownloads, setShowDownloads] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [sharedLinks, setSharedLinks] = useState<Record<string, ShareLink>>(loadSharedLinks);
  const t = useT();
  const offlineTracks = useLibraryStore((s) => s.offlineTracks);
  const removeOffline = useLibraryStore((s) => s.removeOffline);
  const m3uRef = useRef<HTMLInputElement>(null);
  const localRef = useRef<HTMLInputElement>(null);

  const { playSong, recentlyPlayed } = usePlayerStore();
  const likedIds = useLibraryStore((s) => s.likedIds);
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const playlists = useLibraryStore((s) => s.playlists);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);
  const removeFromPlaylist = useLibraryStore((s) => s.removeFromPlaylist);
  const importM3U = useLibraryStore((s) => s.importM3U);
  const localFiles = useLibraryStore((s) => s.localFiles);
  const addLocalFiles = useLibraryStore((s) => s.addLocalFiles);
  const clearLocalFiles = useLibraryStore((s) => s.clearLocalFiles);

  useEffect(() => {
    let cancelled = false;
    getLocalTracks()
      .then((data) => {
        if (!cancelled) setTracks(data || []);
      })
      .catch(() => {
        if (!cancelled) setTracks([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const toSong = (t: any): Song | null => {
    if (!t || typeof t.id !== 'string' || typeof t.title !== 'string') return null;
    return {
      id: t.id,
      title: t.title,
      artist: (t.artists || []).map((a: any) => a.artist?.name).filter(Boolean).join(', ') || 'Local Artist',
      albumArt: t.artworkUrl || '',
      source: 'Local Catalog',
    };
  };
  const localSongs: Song[] = useMemo(
    () => tracks.map(toSong).filter((s): s is Song => !!s),
    [tracks],
  );
  const allKnown: Song[] = useMemo(() => {
    const seen = new Set<string>();
    return [...recentlyPlayed, ...localSongs].filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [recentlyPlayed, localSongs]);
  const likedSongs = useMemo(
    () => likedIds.map((id) => allKnown.find((s) => s.id === id)).filter((s): s is Song => !!s),
    [likedIds, allKnown],
  );

  const rawById = useMemo(() => {
    const m = new Map<string, any>();
    for (const t of tracks) m.set(t.id, t);
    return m;
  }, [tracks]);

  const albums = useMemo(() => {
    const map = new Map<string, { name: string; tracks: Song[]; art: string }>();
    for (const s of localSongs) {
      const raw: any = rawById.get(s.id);
      const name = raw?.album?.title || 'Singles';
      const entry = map.get(name) || { name, tracks: [] as Song[], art: '' };
      entry.tracks.push(s);
      if (!entry.art && s.albumArt) entry.art = s.albumArt;
      map.set(name, entry);
    }
    return [...map.values()];
  }, [localSongs, rawById]);

  const artists = useMemo(() => {
    const map = new Map<string, { name: string; tracks: Song[] }>();
    for (const s of localSongs) {
      const raw: any = rawById.get(s.id);
      const names: string[] =
        (raw?.artists || []).map((a: any) => a.artist?.name).filter(Boolean).length > 0
          ? (raw.artists as any[]).map((a: any) => a.artist.name)
          : [s.artist];
      for (const name of names) {
        const entry = map.get(name) || { name, tracks: [] as Song[] };
        entry.tracks.push(s);
        map.set(name, entry);
      }
    }
    return [...map.values()];
  }, [localSongs, rawById]);

  const handleCreatePlaylist = () => {
    if (!newPlaylistName.trim()) {
      setNotice(t('library_name_first'));
      return;
    }
    const p = createPlaylist(newPlaylistName);
    setNewPlaylistName('');
    setOpenPlaylistId(p.id);
  };

  const handleM3U = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const base = file.name.replace(/\.[a-z0-9]+$/i, '');
      const { matched, total } = importM3U(text, base, allKnown);
      setNotice(
        total === 0
          ? t('library_import_empty')
          : t('library_import_matched', { name: base, m: matched, t: total }),
      );
    } catch {
      setNotice(t('library_import_empty'));
    }
  };

  const handleLocalFiles = (list: FileList | null) => {
    if (!list) return;
    const added = addLocalFiles([...list]);
    setNotice(
      added.length === 0
        ? t('library_no_audio_files')
        : t('library_files_added', { n: added.length, s: added.length === 1 ? '' : 's' }),
    );
  };

  const openPlaylist = useMemo(() => {
    const found = playlists.find((p) => p.id === openPlaylistId);
    if (!found) return null;
    return {
      ...found,
      tracks: Array.isArray(found.tracks) ? found.tracks : [],
    };
  }, [playlists, openPlaylistId]);

  const saveSharedLinks = (next: Record<string, ShareLink>) => {
    setSharedLinks(next);
    try {
      localStorage.setItem(SHARE_LINKS_KEY, JSON.stringify(next));
    } catch {
      // ignore persistence failures
    }
  };

  const copyShareLink = async (shareId: string) => {
    const link = `${window.location.origin}${window.location.pathname}?share=${shareId}`;
    try {
      await navigator.clipboard.writeText(link);
      setNotice(t('library_share_copied'));
    } catch {
      setNotice(t('library_share_link_prefix') + link);
    }
  };

  const sharingIds = useRef<Set<string>>(new Set());

  const handleSharePlaylist = async (pl: { id: string; name: string; tracks: Song[] }) => {
    if (sharingIds.current.has(pl.id)) return;
    const existing = sharedLinks[pl.id];
    if (existing) {
      await copyShareLink(existing.shareId);
      return;
    }
    const token = useAuthStore.getState().token;
    if (!token) {
      setNotice(t('library_share_login'));
      return;
    }
    sharingIds.current.add(pl.id);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(`${API_BASE_URL}/playlists/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: pl.name, tracks: pl.tracks }),
        signal: ctrl.signal,
      });
      if (res.status === 401) {
        useAuthStore.getState().logout();
        setNotice(t('library_session_expired'));
        return;
      }
      if (!res.ok) throw new Error('publish failed');
      const data = await res.json();
      saveSharedLinks({ ...sharedLinks, [pl.id]: { shareId: data.id, editKey: data.editKey } });
      await copyShareLink(data.id);
    } catch {
      setNotice(t('library_share_publish_fail'));
    } finally {
      sharingIds.current.delete(pl.id);
      clearTimeout(timer);
    }
  };

  const handleCopyEditLink = async (playlistId: string) => {
    const link = sharedLinks[playlistId];
    if (!link?.editKey) return;
    const url = `${window.location.origin}${window.location.pathname}?share=${link.shareId}&edit=${link.editKey}`;
      try {
        await navigator.clipboard.writeText(url);
        setNotice(t('library_share_copied'));
      } catch {
        setNotice(t('library_share_link_prefix') + url);
      }
  };

  const handleUnsharePlaylist = async (playlistId: string) => {
    const link = sharedLinks[playlistId];
    if (!link) return;
    const token = useAuthStore.getState().token;
    if (token) {
      try {
        await fetch(`${API_BASE_URL}/playlists/share/${encodeURIComponent(link.shareId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Link mapping is dropped regardless.
      }
    }
    const next = { ...sharedLinks };
    delete next[playlistId];
    saveSharedLinks(next);
    setNotice('Share link revoked.');
  };

  return (
    <div className="px-4 py-6 md:px-8 md:py-10 max-w-7xl mx-auto space-y-8">
      <header className="space-y-1.5">
        <h1 className="text-2xl md:text-4xl font-bold">{likedLocked ? t('nav_liked') : t('library_title')}</h1>
        <p className="text-secondary text-sm md:text-base">
          {likedLocked ? t('library_liked_fav_sub') : t('library_subtitle')}
        </p>
      </header>

      {!likedLocked && <LibraryTabs activeTab={activeTab} setActiveTab={setActiveTab} />}

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm text-zinc-200">
          {notice}
        </div>
      )}

      {activeTab === 'Playlists' && (
        <div className="tab-view space-y-6">
          <div className="action-bar">
            <div className="flex gap-2 flex-1 max-w-md">
              <input
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreatePlaylist()}
                placeholder={t('library_new_playlist_hint')}
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
              <button className="create-btn" onClick={handleCreatePlaylist}>
                {t('library_create_playlist')}
              </button>
            </div>
            <button className="import-btn" onClick={() => m3uRef.current?.click()}>
              {t('library_import_playlist')}
            </button>
            <input
              ref={m3uRef}
              type="file"
              accept=".m3u,.m3u8,audio/x-mpegurl"
              hidden
              onChange={(e) => {
                handleM3U(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {showDownloads ? (
            <div className="space-y-4">
              <button
                onClick={() => setShowDownloads(false)}
                className="flex items-center gap-2 text-sm text-secondary hover:text-primary transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> {t('library_all_playlists')}
              </button>
              <div>
                <h2 className="text-2xl font-bold">{t('library_downloads')}</h2>
                <p className="text-sm text-secondary">
                  {t('library_downloads_subtitle', { n: offlineTracks.length })}
                </p>
              </div>
              {offlineTracks.length === 0 ? (
                <p className="text-sm text-secondary">
                  {t('library_downloads_empty')}
                </p>
              ) : (
                <div className="space-y-2">
                  {offlineTracks.map((ot) => (
                    <div key={ot.id} className="track-list-item group">
                      <ArtworkImage
                        src={ot.albumArt}
                        alt={ot.title}
                        className="w-12 h-12 rounded-lg flex-shrink-0"
                        iconSize="w-5 h-5"
                      />
                      <h3 className="font-semibold text-sm truncate overflow-hidden min-w-0">
                        {ot.title}
                      </h3>
                      <p className="track-artist-col text-xs text-secondary truncate overflow-hidden min-w-0">
                        {formatArtist(ot.artist)}
                      </p>
                      <span className="track-duration-col text-xs text-secondary text-right font-mono">
                        {ot.bytes ? `${(ot.bytes / 1048576).toFixed(1)} MB` : ''}
                      </span>
                      <div className="flex items-center gap-1 justify-self-center">
                        <button
                          onClick={() => removeOffline(ot.id)}
                          aria-label={t('library_remove_download', { name: ot.title })}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/10 transition-all"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            // streamUrl bypasses re-resolution: the service
                            // worker serves the cached bytes (works offline).
                            const toSong = (x: typeof ot) => ({
                              id: x.id,
                              title: x.title,
                              artist: x.artist,
                              albumArt: x.albumArt,
                              source: x.source,
                              streamUrl: x.url,
                            });
                            playSong(toSong(ot), offlineTracks.map(toSong));
                          }}
                          aria-label={t('library_play_offline', { name: ot.title })}
                          className="w-9 h-9 rounded-full bg-primary text-black flex items-center justify-center transition-all hover:scale-105"
                        >
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : openPlaylist ? (
            <div className="space-y-6">
              <button
                onClick={() => setOpenPlaylistId(null)}
                className="px-4 py-2 bg-surface/80 hover:bg-surface text-sm font-medium rounded-full transition border border-white/10"
              >
                ← {t('library_all_playlists')}
              </button>

              <div className="flex flex-col md:flex-row items-start md:items-end gap-6 p-6 md:p-8 rounded-3xl bg-gradient-to-b from-primary/20 via-surface/80 to-base border border-white/10 shadow-2xl">
                <div className="w-48 h-48 bg-surface rounded-2xl shadow-2xl overflow-hidden shrink-0 flex items-center justify-center border border-white/10">
                  {openPlaylist.tracks[0]?.albumArt ? (
                    <img src={openPlaylist.tracks[0].albumArt} alt={openPlaylist.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-5xl">🎵</span>
                  )}
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-secondary">Public Playlist</p>
                  <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-primary">{openPlaylist.name}</h1>
                  <p className="text-sm text-secondary flex items-center gap-2">
                    <span>Nisha Tunez Official</span>
                    <span>•</span>
                    <span>{t('library_tracks_count', { n: openPlaylist.tracks.length, s: openPlaylist.tracks.length === 1 ? '' : 's' })}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 flex-wrap pb-2">
                {openPlaylist.tracks.length > 0 && (
                  <button
                    onClick={() => playSong(openPlaylist.tracks[0], openPlaylist.tracks)}
                    className="w-14 h-14 rounded-full bg-primary text-black flex items-center justify-center hover:scale-105 transition-transform shadow-xl text-xl font-bold"
                  >
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  </button>
                )}
                <button
                  onClick={() => handleSharePlaylist(openPlaylist)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-white/5 border border-white/10 rounded-full text-sm text-zinc-200 hover:bg-white/10 transition-all font-semibold"
                >
                  <Share2 className="w-4 h-4" />
                  {sharedLinks[openPlaylist.id] ? t('library_copy_link') : t('library_share')}
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(t('library_delete_confirm', { name: openPlaylist.name }))) {
                      deletePlaylist(openPlaylist.id);
                      setOpenPlaylistId(null);
                    }
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 bg-white/5 border border-white/10 rounded-full text-sm text-zinc-300 hover:bg-white/10 font-semibold"
                >
                  <Trash2 className="w-4 h-4" /> {t('library_delete')}
                </button>
              </div>

              {openPlaylist.tracks.length === 0 ? (
                <p className="text-sm text-secondary">
                  {t('library_playlist_empty')}
                </p>
              ) : (
                <div className="space-y-1">
                  <div className="border-b border-border pb-2 grid grid-cols-12 text-xs font-semibold text-secondary px-4 uppercase tracking-wider">
                    <div className="col-span-1">#</div>
                    <div className="col-span-7">Title</div>
                    <div className="col-span-3">Source</div>
                    <div className="col-span-1 text-right">Actions</div>
                  </div>
                  {openPlaylist.tracks.map((song, sIdx) => (
                    <div key={song.id} className="grid grid-cols-12 items-center px-4 py-3 hover:bg-white/5 rounded-xl transition group text-sm">
                      <div className="col-span-1 text-secondary group-hover:text-primary font-mono">{sIdx + 1}</div>
                      <div className="col-span-7 flex items-center gap-3 min-w-0">
                        <ArtworkImage
                          src={song.albumArt}
                          alt={song.title}
                          className="w-10 h-10 rounded-lg flex-shrink-0 object-cover"
                          iconSize="w-4 h-4"
                        />
                        <div className="truncate min-w-0">
                          <p className="font-semibold text-primary truncate">{song.title}</p>
                          <button
                            onClick={() => useNavStore.getState().openArtist(song.artist)}
                            className="text-xs text-secondary truncate hover:underline block text-left"
                          >
                            {formatArtist(song.artist)}
                          </button>
                        </div>
                      </div>
                      <div className="col-span-3 text-secondary text-xs truncate">{song.source || 'Local'}</div>
                      <div className="col-span-1 flex items-center justify-end gap-2">
                        <button
                          onClick={() => removeFromPlaylist(openPlaylist.id, song.id)}
                          aria-label={t('library_remove_track', { name: song.title })}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-secondary hover:text-white hover:bg-white/10 transition-all"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => playSong(song, openPlaylist.tracks)}
                          aria-label={`Play ${song.title}`}
                          className="w-9 h-9 rounded-full bg-primary text-black flex items-center justify-center transition-all hover:scale-105 shadow"
                        >
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="main-grid">
              <button 
                className="grid-card featured text-left transition-all duration-300 hover:scale-[1.02]" 
                style={{ background: 'linear-gradient(135deg, rgba(244, 63, 94, 0.28) 0%, rgba(225, 29, 72, 0.08) 100%)', border: '1px solid rgba(244, 63, 94, 0.35)' }}
                onClick={() => setActiveTab('Songs')}
              >
                <div className="card-icon text-rose-400"><Heart className="w-6 h-6 fill-rose-400/30" /></div>
                <h3>{t('nav_liked')}</h3>
                <p>
                  {t('library_tracks_count', { n: likedSongs.length, s: likedSongs.length === 1 ? '' : 's' })} · {t('library_liked_card_hint')}
                </p>
              </button>
              <button 
                className="grid-card featured text-left transition-all duration-300 hover:scale-[1.02]" 
                style={{ background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.28) 0%, rgba(37, 99, 235, 0.08) 100%)', border: '1px solid rgba(6, 182, 212, 0.35)' }}
                onClick={() => setShowDownloads(true)}
              >
                <div className="card-icon text-cyan-400"><Download className="w-6 h-6" /></div>
                <h3>{t('library_downloads')}</h3>
                <p>{t('library_downloads_saved', { n: offlineTracks.length })}</p>
              </button>
              <div
                className="grid-card featured opacity-60"
                title={t('library_exported_hint')}
              >
                <div className="card-icon"><FolderOpen className="w-6 h-6" /></div>
                <h3>{t('library_exported')}</h3>
                <p>{t('library_exported_hint')}</p>
              </div>
              {playlists.map((p) => (
                <button key={p.id} className="grid-card text-left" onClick={() => setOpenPlaylistId(p.id)}>
                  <div className="card-icon"><ListMusic className="w-6 h-6" /></div>
                  <h3 className="truncate">{p.name}</h3>
                  <p>
                    {t('library_tracks_count', { n: p.tracks.length, s: p.tracks.length === 1 ? '' : 's' })}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'Songs' && (
        <div className="tab-view space-y-4">
          {!likedLocked && (
          <button
            className="quick-banner text-left w-full"
            onClick={() => setLikedOnly((v) => !v)}
            aria-pressed={likedOnly}
          >
            <h3>{t('library_liked_collection')}</h3>
            <p>
              {t('library_songs_saved', { n: likedSongs.length, s: likedSongs.length === 1 ? '' : 's' })}
              {likedOnly ? t('library_liked_only_on') : t('library_liked_only_off')}
            </p>
          </button>
          )}
          <div className="songs-table space-y-2">
            {(likedOnly ? likedSongs : localSongs).map((song) => (
              <SongTableRow
                key={song.id}
                song={song}
                duration={fmtDuration(tracks.find((t) => t.id === song.id)?.duration)}
                showLike
                queue={likedOnly ? likedSongs : localSongs}
              />
            ))}
            {(likedOnly ? likedSongs : localSongs).length === 0 && (
              <p className="text-sm text-secondary">
                {likedOnly ? t('library_no_liked') : t('library_no_songs')}
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'Albums' && (
        <div className="tab-view space-y-4">
          <h2 className="text-xl font-bold">{t('library_liked_albums')}</h2>
          {albums.length === 0 ? (
            <p className="text-sm text-secondary">{t('library_no_albums')}</p>
          ) : (
            <div className="album-grid main-grid">
              {albums.map((a) => (
                <button
                  key={a.name}
                  className="grid-card text-left"
                  onClick={() => a.tracks.length > 0 && playSong(a.tracks[0], a.tracks)}
                >
                  <ArtworkImage
                    src={a.art}
                    alt={a.name}
                    className="w-full aspect-square rounded-xl mb-3"
                    iconSize="w-10 h-10"
                  />
                  <h3 className="truncate">{a.name}</h3>
                  <p>
                    {t('library_tracks_count', { n: a.tracks.length, s: a.tracks.length === 1 ? '' : 's' })}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'Artists' && (
        <div className="tab-view space-y-4">
          <h2 className="text-xl font-bold">{t('library_liked_artists')}</h2>
          {artists.length === 0 ? (
            <p className="text-sm text-secondary">{t('library_no_artists')}</p>
          ) : (
            <div className="artist-grid main-grid">
              {artists.map((a) => (
                <button
                  key={a.name}
                  className="grid-card text-left"
                  onClick={() => a.tracks.length > 0 && playSong(a.tracks[0], a.tracks)}
                >
                  <div className="w-20 h-20 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-2xl font-bold text-primary mb-3">
                    {a.name.charAt(0).toUpperCase()}
                  </div>
                  <h3 className="truncate">{a.name}</h3>
                  <p>
                    {t('library_tracks_count', { n: a.tracks.length, s: a.tracks.length === 1 ? '' : 's' })}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'Local' && (
        <div className="tab-view space-y-4">
          <div className="local-header-bar">
            <div>
              <h2>{t('library_local_title')}</h2>
              <p>{t('library_local_hint')}</p>
            </div>
            <label className="import-file-btn">
              {t('library_open_files')}
              <input
                ref={localRef}
                type="file"
                accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac"
                multiple
                hidden
                onChange={(e) => {
                  handleLocalFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          {localFiles.length === 0 ? (
            <div className="p-8 bg-surface border border-border rounded-2xl text-secondary text-sm flex items-center gap-3">
              <Music className="w-5 h-5 flex-shrink-0" />
              {t('library_no_local')}
            </div>
          ) : (
            <>
              <div className="flex justify-end">
                <button
                  onClick={clearLocalFiles}
                  className="text-xs text-secondary hover:text-primary transition-colors"
                >
                  {t('library_clear_count', { n: localFiles.length })}
                </button>
              </div>
              <div className="local-songs-list space-y-2">
                {localFiles.map((f) => {
                  const song: Song = {
                    id: `local-${f.id}`,
                    title: f.name,
                    artist: t('library_local_file'),
                    albumArt: '',
                    streamUrl: f.url,
                    source: 'Local File',
                  };
                  return (
                    <SongTableRow
                      key={f.id}
                      song={song}
                      duration={fmtSize(f.size)}
                      queue={localFiles.map((lf) => ({
                        id: `local-${lf.id}`,
                        title: lf.name,
                        artist: t('library_local_file'),
                        albumArt: '',
                        streamUrl: lf.url,
                        source: 'Local File',
                      }))}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {recentlyPlayed.length > 0 && activeTab !== 'Songs' && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">{t('library_recently_played')}</h2>
          <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
            {recentlyPlayed.map((t) => (
              <button
                key={`recent-${t.id}`}
                onClick={() => playSong(t, recentlyPlayed)}
                className="group w-32 flex-shrink-0 text-left"
              >
                <div className="relative">
                  <ArtworkImage
                    src={t.albumArt}
                    alt={t.title}
                    className="w-32 h-32 rounded-2xl"
                    iconSize="w-8 h-8"
                  />
                  <span className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Play className="w-8 h-8 text-white fill-current" />
                  </span>
                </div>
                <p className="card-title mt-2 text-sm font-medium">{t.title}</p>
                <span className="block max-w-full text-left text-xs text-secondary truncate">
                  {formatArtist(t.artist)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
