import React, { useEffect, useState } from 'react';
import { LogOut, Pencil, Check, X, Music } from 'lucide-react';
import { useAuthStore } from '../hooks/useAuthStore';
import { useLibraryStore } from '../hooks/useLibraryStore';
import { useSettingsStore } from '../hooks/useSettingsStore';
import { useT } from '../i18n/useT';
import { toast } from '../hooks/useToastStore';
import { ArtworkImage } from '../components/ui/ArtworkImage';

interface ProfileData {
  id: string;
  email: string;
  username: string;
  memberSince: string;
  profile: { displayName?: string; avatarUrl?: string; bio?: string } | null;
  stats: {
    likedTracks: number;
    likedAlbums: number;
    playlists: number;
    followedArtists: number;
    totalPlays: number;
  };
}

function AuthForm() {
  const t = useT();
  const { login, register, loading, error } = useAuthStore();
  const onboardedName = useSettingsStore((s) => s.displayName);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState(onboardedName);
  const [password, setPassword] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok =
      mode === 'login'
        ? await login(email.trim(), password)
        : await register(email.trim(), username.trim(), password);
    if (ok) {
      // Merge any pre-login local likes/playlists into the account.
      await useLibraryStore.getState().pullLibrary().catch(() => undefined);
    }
  };

  const input =
    'w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-primary/50';

  return (
    <div className="max-w-md mx-auto bg-surface/70 border border-border/80 rounded-3xl p-8 space-y-6">
      <div className="text-center space-y-1">
        <h2 className="text-2xl font-bold">{mode === 'login' ? t('profile_welcome_back') : t('profile_join')}</h2>
        <p className="text-sm text-secondary">
          {mode === 'login' ? t('profile_welcome_hint') : t('profile_join_hint')}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/5">
        {(['login', 'register'] as const).map((m) => (
          <button
            key={m}
            onClick={() => {
              setMode(m);
              if (m === 'register') {
                setUsername((u) => u || useSettingsStore.getState().displayName);
              }
            }}
            className={`py-2 rounded-lg text-sm font-medium transition-all ${
              mode === m ? 'bg-white text-black' : 'text-secondary hover:text-primary'
            }`}
          >
            {m === 'login' ? t('profile_login') : t('profile_signup')}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-3">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t('profile_email')}
          className={input}
        />
        {mode === 'register' && (
          <input
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={t('profile_username')}
            className={input}
          />
        )}
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t('profile_password')}
          className={input}
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-white text-black rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {loading ? t('profile_please_wait') : mode === 'login' ? t('profile_login') : t('profile_create_account')}
        </button>
      </form>
    </div>
  );
}

export const ProfilePage = () => {
  const t = useT();
  const { token, user, logout, fetchMe, authFetch } = useAuthStore();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      const ok = await fetchMe();
      if (!ok || cancelled) {
        setLoading(false);
        return;
      }
      try {
        const [pRes, hRes] = await Promise.all([
          authFetch('/profiles/me'),
          authFetch('/profiles/me/history?limit=10'),
        ]);
        if (cancelled) return;
        if (pRes.ok) {
          const p = await pRes.json();
          setProfile(p);
          setDisplayName(p.profile?.displayName || p.username);
          setBio(p.profile?.bio || '');
        }
        if (hRes.ok) setHistory(await hRes.json());
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const saveProfile = async () => {
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      const res = await authFetch('/profiles/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName: displayName.trim().slice(0, 40), bio: bio.trim().slice(0, 500) }),
      });
      if (res.ok) {
        const updated = await res.json();
        setProfile((p) => (p ? { ...p, profile: { ...p.profile, ...updated } } : p));
        setEditing(false);
      } else {
        toast(t('profile_save_failed'));
      }
    } catch {
      toast(t('profile_save_failed'));
    } finally {
      setSaving(false);
    }
  };

  if (!token || !user) {
    return (
      <div className="px-4 py-6 md:px-8 md:py-10 max-w-7xl mx-auto space-y-8">
        <header className="space-y-2">
          <h1 className="text-2xl md:text-4xl font-bold">{t('profile_title')}</h1>
          <p className="text-secondary">{t('profile_subtitle')}</p>
        </header>
        <AuthForm />
      </div>
    );
  }

  const name = profile?.profile?.displayName || user.username;

  return (
    <div className="px-4 py-6 md:px-8 md:py-10 max-w-3xl mx-auto space-y-8">
      <div className="flex items-center gap-5">
        {profile?.profile?.avatarUrl ? (
          <ArtworkImage
            src={profile.profile.avatarUrl}
            alt={name}
            className="w-20 h-20 rounded-full"
            iconSize="w-8 h-8"
          />
        ) : (
          <div className="w-20 h-20 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-3xl font-bold text-primary flex-shrink-0">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-xl md:text-3xl font-bold truncate">{name}</h1>
          <p className="text-sm text-secondary truncate">
            @{user.username} · {user.email}
          </p>
          {profile?.memberSince && (
            <p className="text-xs text-secondary mt-1">
              {t('profile_member_since', { date: new Date(profile.memberSince).toLocaleDateString() })}
            </p>
          )}
          {profile?.profile?.bio && !editing && (
            <p className="text-sm text-zinc-300 mt-2">{profile.profile.bio}</p>
          )}
        </div>
        <button
          onClick={logout}
          title={t('profile_logout')}
          aria-label={t('profile_logout')}
          className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-secondary hover:text-white hover:bg-white/10 transition-all flex-shrink-0"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>

      <section className="bg-surface/70 border border-border/80 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">{t('profile_about')}</h2>
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-1.5 text-xs text-secondary hover:text-primary transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" /> {t('profile_edit')}
            </button>
          )}
        </div>
        {editing ? (
          <div className="space-y-3">
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t('profile_display_name')}
              maxLength={60}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <input
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={t('profile_bio')}
              maxLength={200}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <div className="flex gap-2">
              <button
                onClick={saveProfile}
                disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2 bg-white text-black rounded-xl text-sm font-semibold hover:opacity-90 disabled:opacity-50"
              >
                <Check className="w-4 h-4" /> {saving ? t('profile_saving') : t('profile_save')}
              </button>
              <button
                onClick={() => {
                  setEditing(false);
                  setDisplayName(profile?.profile?.displayName || user.username);
                  setBio(profile?.profile?.bio || '');
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-zinc-300 hover:bg-white/10"
              >
                <X className="w-4 h-4" /> {t('profile_cancel')}
              </button>
            </div>
          </div>
        ) : loading ? (
          <p className="text-sm text-secondary">{t('profile_loading')}</p>
        ) : profile ? (
          <div className="main-grid">
            {[
              { label: t('profile_stat_liked'), value: profile.stats.likedTracks },
              { label: t('profile_stat_playlists'), value: profile.stats.playlists },
              { label: t('profile_stat_artists'), value: profile.stats.followedArtists },
              { label: t('profile_stat_plays'), value: profile.stats.totalPlays },
            ].map((s) => (
              <div key={s.label} className="grid-card">
                <h3 className="text-2xl">{s.value}</h3>
                <p>{s.label}</p>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {history.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t('profile_recent_history')}</h2>
          <div className="space-y-2">
            {history.map((h: any) => (
              <div key={h.id} className="track-list-item">
                <Music className="w-5 h-5 text-secondary justify-self-center" />
                <h3 className="font-semibold text-sm truncate overflow-hidden min-w-0">
                  {h.title || h.track?.title || t('profile_unknown_track')}
                </h3>
                <p className="track-artist-col text-xs text-secondary truncate overflow-hidden min-w-0">
                  {h.artist ||
                    (h.track?.artists || []).map((a: any) => a.artist?.name).filter(Boolean).join(', ')}
                </p>
                <span className="track-duration-col text-xs text-secondary text-right">
                  {h.createdAt ? new Date(h.createdAt).toLocaleDateString() : ''}
                </span>
                <span />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
