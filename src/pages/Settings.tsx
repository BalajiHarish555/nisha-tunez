import React, { useEffect, useMemo, useState } from 'react';
import { Wifi, WifiOff, Database, Trash2, Download, Upload, RotateCcw, Info, Check, Volume2, Palette, Languages, Mic, Search as SearchIcon, X } from 'lucide-react';
import { useSettingsStore, clearAppData, AudioQualityPref, ACCENTS, LyricSize } from '../hooks/useSettingsStore';
import { usePlayerStore } from '../hooks/usePlayerStore';
import { useT } from '../i18n/useT';
import { useLibraryStore } from '../hooks/useLibraryStore';
import { useShowMandala } from '../components/player/mandalaStore';
import { API_BASE_URL } from '../utils/api';
import { EQ_FREQS, EQ_PRESETS, formatFreq } from '../audio/dsp';

const EQ_PRESET_LABEL_KEY: Record<string, string> = {
  flat: 'settings_eq_preset_flat',
  bass: 'settings_eq_preset_bass',
  vocal: 'settings_eq_preset_vocal',
  bright: 'settings_eq_preset_bright',
  warm: 'settings_eq_preset_warm',
};

function Section({
  title,
  subtitle,
  icon,
  hidden,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  hidden?: boolean;
  children: React.ReactNode;
}) {
  if (hidden) return null;
  return (
    <section className="bg-surface/70 border border-border/80 rounded-2xl p-5 md:p-6 space-y-4">
      <div className="flex items-center gap-3">
        {icon && (
          <span className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0 text-primary">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-base font-bold text-primary truncate">{title}</h2>
          {subtitle && <p className="text-xs text-secondary mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Row({
  label,
  hint,
  control,
}: {
  label: string;
  hint?: string;
  control: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-100">{label}</p>
        {hint && <p className="text-xs text-secondary mt-0.5">{hint}</p>}
      </div>
      <div className="flex-shrink-0">{control}</div>
    </div>
  );
}

function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  // Thumb must contrast the track in both states. All accent colours are
  // light enough that a dark thumb gives ≥3:1 contrast on the ON track.
  // The OFF track uses a solid zinc so the boundary is always visible.
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative w-11 h-6 rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-base ${
        on ? 'bg-primary' : 'bg-zinc-700 hover:bg-zinc-600'
      }`}
    >
      <span
        className={`block w-5 h-5 rounded-full shadow-md transition-all duration-200 ${
          on
            ? 'translate-x-5 bg-zinc-900'
            : 'translate-x-0 bg-white'
        }`}
      />
    </button>
  );
}

const QUALITY_OPTIONS: Array<{ id: AudioQualityPref; title: string; hint: string }> = [
  { id: 'best', title: 'Best available', hint: '320kbps when matched, else YouTube best' },
  { id: 'saver', title: 'Data saver', hint: 'YouTube streams only · less data' },
];



export const SettingsPage = () => {
  const {
    audioQuality,
    setAudioQuality,
    hiFi,
    setHiFi,
    autoplayNext,
    setAutoplayNext,
    karaokeAutoscroll,
    setKaraokeAutoscroll,
    accent,
    setAccent,
    glow,
    setGlow,
    lyricSize,
    setLyricSize,
    eqGains,
    eqPreset,
    setEqBand,
    setEqPreset,
    resetEq,
    normalizeLoudness,
    setNormalizeLoudness,
    crossfadeSec,
    setCrossfadeSec,
    mandalaIntensity,
    setMandalaIntensity,
    mandalaSpeed,
    setMandalaSpeed,
    clearKaraokeOffsets,
    localUsageBytes,
    lang,
    setLang,
  } = useSettingsStore();
  const refreshEq = usePlayerStore((s) => s.refreshEq);
  const { showMandala, setShowMandala } = useShowMandala();
  const t = useT();
  const playlists = useLibraryStore((s) => s.playlists);

  const [notice, setNotice] = useState<string | null>(null);
  const [backend, setBackend] = useState<{ ok: boolean; ms: number } | null>(null);
  const [secQuery, setSecQuery] = useState('');
  // Echo-style section filter: match translated titles/subtitles plus
  // plain-English keywords so both languages find every group.
  const showSection = useMemo(() => {
    const q = secQuery.trim().toLowerCase();
    return (...texts: Array<string | undefined>) => {
      if (q === '') return true;
      return texts.some((x) => (x || '').toLowerCase().includes(q));
    };
  }, [secQuery]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    let cancelled = false;
    const t0 = performance.now();
    fetch(`${API_BASE_URL}/health`)
      .then((r) => {
        if (!cancelled) setBackend({ ok: r.ok, ms: Math.round(performance.now() - t0) });
      })
      .catch(() => {
        if (!cancelled) setBackend({ ok: false, ms: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const usageKB = (localUsageBytes() / 1024).toFixed(1);

  const handleClearRecents = () => {
    if (!window.confirm(t('settings_clear_recents_confirm'))) {
      return;
    }
    try {
      localStorage.removeItem('aura-recently-played');
    } catch {
      // ignore
    }
    usePlayerStore.setState({ recentlyPlayed: [] });
    setNotice(t('settings_recents_cleared'));
  };

  const handleResetOffsets = () => {
    const n = clearKaraokeOffsets();
    setNotice(n === 0 ? t('settings_offsets_none') : t('settings_offsets_reset', { n, s: n === 1 ? '' : 's' }));
  };

  const handleBackupAll = () => {
    // Echo-style full backup: every local key (likes, playlists, recents,
    // settings, volume, karaoke offsets) in one portable JSON file.
    const data: Record<string, string> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('aura-') || k.startsWith('karaoke-offset::'))) {
          data[k] = localStorage.getItem(k) || '';
        }
      }
    } catch {
      setNotice(t('settings_backup_fail'));
      return;
    }
    const payload = { app: 'Yazh Isai', kind: 'full-backup', exportedAt: new Date().toISOString(), data };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yazh-isai-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setNotice(t('settings_backed_up', { n: Object.keys(data).length }));
  };

  const handleRestoreAll = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed?.kind !== 'full-backup' || typeof parsed?.data !== 'object') {
        setNotice(t('settings_restore_bad_file'));
        return;
      }
      let count = 0;
      const entries = Object.entries(parsed.data as Record<string, unknown>).slice(0, 200);
      for (const [k, v] of entries) {
        if (
          (k.startsWith('aura-') || k.startsWith('karaoke-offset::')) &&
          typeof v === 'string' &&
          v.length <= 500_000
        ) {
          try {
            localStorage.setItem(k, v);
            count++;
          } catch {
            break;
          }
        }
      }
      setNotice(t('settings_restored', { n: count }));
      setTimeout(() => window.location.reload(), 1200);
    } catch {
      setNotice(t('settings_restore_fail'));
    }
  };

  const handleExport = () => {
    const payload = {
      app: 'Yazh Isai',
      exportedAt: new Date().toISOString(),
      playlists,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yazh-isai-playlists.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setNotice(t('settings_exported', { n: playlists.length, s: playlists.length === 1 ? '' : 's' }));
  };

  const handleResetAll = () => {
    if (!window.confirm(t('settings_reset_confirm'))) {
      return;
    }
    clearAppData();
    window.location.reload();
  };

  return (
    <div className="px-4 py-6 md:px-8 md:py-10 max-w-[720px] mx-auto space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl md:text-4xl font-bold">{t('settings_title')}</h1>
        <p className="text-secondary">{t('settings_subtitle')}</p>
      </header>

      <div className="relative">
        <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary pointer-events-none" />
        <input
          type="text"
          value={secQuery}
          onChange={(e) => setSecQuery(e.target.value)}
          placeholder={t('settings_search_placeholder')}
          aria-label={t('settings_search_placeholder')}
          className="w-full bg-surface/90 border border-border rounded-full pl-11 pr-10 py-3 text-sm text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
        />
        {secQuery && (
          <button
            onClick={() => setSecQuery('')}
            aria-label={t('search_clear')}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-secondary hover:text-primary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {notice && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-primary/10 border border-primary/20 text-sm text-zinc-100">
          <Check className="w-4 h-4 text-primary flex-shrink-0" />
          {notice}
        </div>
      )}

      <Section
        title={t('settings_playback')}
        subtitle={t('settings_playback_hint')}
        icon={<Volume2 className="w-4 h-4" />}
        hidden={!showSection(t('settings_playback'), t('settings_playback_hint'), 'playback audio quality equalizer eq crossfade saver normalize volume')}
      >
        <div className="space-y-3">
          <p className="text-sm font-medium text-zinc-100">{t('settings_audio_quality')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {QUALITY_OPTIONS.map((o) => (
              <button
                key={o.id}
                onClick={() => setAudioQuality(o.id)}
                aria-pressed={audioQuality === o.id}
                className={`text-left px-4 py-3 rounded-xl border transition-all ${
                  audioQuality === o.id
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
                }`}
              >
                <span className="block text-sm">{o.id === 'best' ? t('settings_quality_best') : t('settings_quality_saver')}</span>
                <span
                  className={`block text-xs mt-0.5 ${
                    audioQuality === o.id ? 'text-zinc-700' : 'text-secondary'
                  }`}
                >
                  {o.id === 'best' ? t('settings_quality_best_hint') : t('settings_quality_saver_hint')}
                </span>
              </button>
            ))}
          </div>
        </div>
        <Row
          label={t('settings_hifi')}
          hint={t('settings_hifi_hint')}
          control={
            <Toggle on={hiFi} onChange={setHiFi} label={t('settings_hifi')} />
          }
        />
        <Row
          label={t('settings_autoplay')}
          hint={t('settings_autoplay_hint')}
          control={
            <Toggle
              on={autoplayNext}
              onChange={setAutoplayNext}
              label={t('settings_autoplay')}
            />
          }
        />
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-zinc-100">{t('settings_eq')}</p>
            {eqGains.some((v) => v !== 0) && (
              <button
                onClick={() => {
                  resetEq();
                  refreshEq();
                }}
                className="text-xs text-secondary hover:text-white transition-colors"
              >
                {t('settings_eq_reset')}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {EQ_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setEqPreset(p.id);
                  refreshEq();
                }}
                aria-pressed={eqPreset === p.id}
                className={`px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                  eqPreset === p.id
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
                }`}
              >
                {t(EQ_PRESET_LABEL_KEY[p.id] || 'settings_eq_preset_flat')}
              </button>
            ))}
          </div>
          {EQ_FREQS.map((freq, i) => {
            const label = formatFreq(freq);
            const v = eqGains[i] ?? 0;
            return (
              <div key={freq} className="flex items-center gap-3">
                <span className="w-12 flex-shrink-0 text-sm text-secondary font-mono tabular-nums">{label}</span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={v}
                  onChange={(e) => {
                    setEqBand(i, parseFloat(e.target.value));
                    refreshEq();
                  }}
                  aria-label={`${label} Hz gain`}
                  style={{ '--volume-percent': `${((v + 12) / 24) * 100}%` } as any}
                  className="volume-slider w-full min-w-0 cursor-pointer"
                />
                <span className="w-16 flex-shrink-0 text-right text-sm font-mono tabular-nums text-zinc-100">
                  {v > 0 ? `+${v}` : v} dB
                </span>
              </div>
            );
          })}
          <Row
            label={t('settings_eq_normalize')}
            hint={t('settings_eq_normalize_hint')}
            control={
              <Toggle
                on={normalizeLoudness}
                onChange={(v) => {
                  setNormalizeLoudness(v);
                  refreshEq();
                }}
                label={t('settings_eq_normalize')}
              />
            }
          />
        </div>
        <div className="space-y-3">
          <p className="text-sm font-medium text-zinc-100">{t('settings_crossfade')}</p>
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: 'Off', sec: 0 },
              { label: '2s', sec: 2 },
              { label: '4s', sec: 4 },
              { label: '6s', sec: 6 },
            ].map((o) => (
              <button
                key={o.label}
                onClick={() => setCrossfadeSec(o.sec)}
                aria-pressed={crossfadeSec === o.sec}
                className={`py-2.5 rounded-xl border text-sm transition-all ${
                  crossfadeSec === o.sec
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
                }`}
              >
                {o.label === 'Off' ? t('settings_crossfade_off') : o.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-secondary">
            {crossfadeSec === 0
              ? t('settings_crossfade_off_hint')
              : t('settings_crossfade_on_hint', { s: crossfadeSec })}
          </p>
        </div>
      </Section>

      <Section
        title={t('settings_appearance')}
        subtitle={t('settings_appearance_hint')}
        icon={<Palette className="w-4 h-4" />}
        hidden={!showSection(t('settings_appearance'), t('settings_appearance_hint'), 'appearance theme accent color glow lyric size text display')}
      >
        <div className="space-y-3">
          <p className="text-sm font-medium text-zinc-100">{t('settings_accent')}</p>
          <div className="flex gap-3 flex-wrap">
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                onClick={() => setAccent(a.id)}
                title={a.name}
                aria-label={`${a.name} accent`}
                aria-pressed={accent === a.id}
                className={`w-10 h-10 rounded-full border-2 transition-all ${
                  accent === a.id
                    ? 'border-white scale-110 shadow-lg'
                    : 'border-white/20 hover:border-white/50 hover:scale-105'
                }`}
                style={{ backgroundColor: a.hex }}
              />
            ))}
          </div>
          <p className="text-xs text-secondary">
            {t('settings_accent_hint')}
          </p>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-medium text-zinc-100">{t('settings_lyric_size')}</p>
          <div className="grid grid-cols-3 gap-2">
            {(['s', 'm', 'l'] as LyricSize[]).map((s) => (
              <button
                key={s}
                onClick={() => setLyricSize(s)}
                aria-pressed={lyricSize === s}
                className={`py-2.5 rounded-xl border text-sm transition-all ${
                  lyricSize === s
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
                }`}
              >
                {s === 's' ? t('settings_size_small') : s === 'm' ? t('settings_size_medium') : t('settings_size_large')}
              </button>
            ))}
          </div>
        </div>
        <Row
          label={t('settings_glow')}
          hint={t('settings_glow_hint')}
          control={
            <Toggle on={glow} onChange={setGlow} label={t('settings_glow')} />
          }
        />
        <Row
          label="Mandala Art"
          hint="Show ornamental gold mandala behind cover art in Now Playing"
          control={
            <Toggle on={showMandala} onChange={setShowMandala} label="Mandala Art" />
          }
        />
        {showMandala && (
          <div className="space-y-4 pt-2 px-1">
            <div className="py-3 px-4 bg-white/5 border border-white/10 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white">Mandala Intensity</span>
                <span className="text-xs font-mono text-amber-400">{Math.round((mandalaIntensity || 1.0) * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.1"
                value={mandalaIntensity || 1.0}
                onChange={(e) => setMandalaIntensity(parseFloat(e.target.value))}
                className="w-full h-2 accent-amber-500 cursor-pointer rounded-lg bg-white/10"
                aria-label="Mandala Intensity"
              />
            </div>
            <div className="py-3 px-4 bg-white/5 border border-white/10 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white">Rotation Speed</span>
                <span className="text-xs font-mono text-amber-400">{Math.round((mandalaSpeed || 1.0) * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="3.0"
                step="0.1"
                value={mandalaSpeed || 1.0}
                onChange={(e) => setMandalaSpeed(parseFloat(e.target.value))}
                className="w-full h-2 accent-amber-500 cursor-pointer rounded-lg bg-white/10"
                aria-label="Rotation Speed"
              />
            </div>
          </div>
        )}
      </Section>

      <Section
        title={t('settings_language')}
        subtitle={t('settings_language_hint')}
        icon={<Languages className="w-4 h-4" />}
        hidden={!showSection(t('settings_language'), t('settings_language_hint'), 'language tamil english locale translate')}
      >
        <div className="grid grid-cols-2 gap-2">
          {(['en', 'ta'] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              aria-pressed={lang === l}
              className={`py-3 rounded-xl border transition-all ${
                lang === l
                  ? 'bg-white text-black border-white font-semibold'
                  : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
              }`}
            >
              <span className="block text-sm font-medium">{l === 'en' ? 'English' : 'தமிழ்'}</span>
              <span className={`block text-xs mt-0.5 ${lang === l ? 'text-zinc-700' : 'text-secondary'}`}>
                {l === 'en' ? t('settings_language_default') : t('settings_language_preview_note')}
              </span>
            </button>
          ))}
        </div>
        <p className="text-xs text-secondary">{t('settings_language_default_note')}</p>
      </Section>

      <Section
        title={t('settings_lyrics_karaoke')}
        subtitle={t('settings_lyrics_karaoke_hint')}
        icon={<Mic className="w-4 h-4" />}
        hidden={!showSection(t('settings_lyrics_karaoke'), t('settings_lyrics_karaoke_hint'), 'lyrics karaoke autoscroll sync timing offset words')}
      >
        <Row
          label={t('settings_autoscroll')}
          hint={t('settings_autoscroll_hint')}
          control={
            <Toggle on={karaokeAutoscroll} onChange={setKaraokeAutoscroll} label={t('settings_autoscroll')} />
          }
        />
        <Row
          label={t('settings_reset_offsets')}
          hint={t('settings_reset_offsets_hint')}
          control={
            <button
              onClick={handleResetOffsets}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-zinc-200 hover:bg-white/10 transition-all"
            >
              <RotateCcw className="w-4 h-4" /> {t('settings_reset')}
            </button>
          }
        />
      </Section>

      <Section
        title={t('settings_library_data')}
        subtitle={t('settings_library_data_hint')}
        icon={<Database className="w-4 h-4" />}
        hidden={!showSection(t('settings_library_data'), t('settings_library_data_hint'), 'library data backup restore export playlists clear history reset erase storage delete')}
      >
        <Row
          label={t('settings_export_playlists')}
          hint={t('settings_export_playlists_hint', { n: playlists.length, s: playlists.length === 1 ? '' : 's' })}
          control={
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <Download className="w-4 h-4" /> {t('settings_export')}
            </button>
          }
        />
        <Row
          label={t('settings_backup_all')}
          hint={t('settings_backup_all_hint')}
          control={
            <button
              onClick={handleBackupAll}
              className="flex items-center gap-2 px-4 py-2 bg-white text-black rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <Download className="w-4 h-4" /> {t('settings_backup')}
            </button>
          }
        />
        <Row
          label={t('settings_restore')}
          hint={t('settings_restore_hint')}
          control={
            <label className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-zinc-200 hover:bg-white/10 transition-all cursor-pointer">
              <Upload className="w-4 h-4" /> {t('settings_restore_btn')}
              <input
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  handleRestoreAll(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          }
        />
        <Row
          label={t('settings_clear_recents')}
          hint={t('settings_clear_recents_hint')}
          control={
            <button
              onClick={handleClearRecents}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-zinc-200 hover:bg-white/10 transition-all"
            >
              <Trash2 className="w-4 h-4" /> {t('settings_clear')}
            </button>
          }
        />
        <Row
          label={t('settings_reset_all')}
          hint={t('settings_reset_all_hint')}
          control={
            <button
              onClick={handleResetAll}
              className="flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-300 hover:bg-red-500/20 transition-all"
            >
              <Trash2 className="w-4 h-4" /> {t('settings_reset_all_btn')}
            </button>
          }
        />
      </Section>

      <Section
        title={t('settings_system')}
        subtitle={t('settings_system_hint')}
        icon={<Info className="w-4 h-4" />}
        hidden={!showSection(t('settings_system'), t('settings_system_hint'), 'system backend server health status storage version online offline connection')}
      >
        <Row
          label={t('settings_backend')}
          hint={
            backend === null
              ? t('settings_backend_checking')
              : backend.ok
                ? t('settings_backend_online', { ms: backend.ms })
                : t('settings_backend_offline')
          }
          control={
            <span
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${
                backend?.ok ? 'bg-[#1db954]/15 text-[#1db954]' : 'bg-white/5 text-secondary'
              }`}
            >
              {backend?.ok ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {backend === null ? t('settings_backend_checking') : backend.ok ? t('settings_online') : t('settings_offline')}
            </span>
          }
        />
        <Row
          label={t('settings_storage')}
          hint={t('settings_storage_hint')}
          control={
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/5 text-zinc-300">
              <Database className="w-3.5 h-3.5" />
              {usageKB} KB
            </span>
          }
        />
        <Row
          label={t('settings_version')}
          hint={t('settings_version_hint')}
          control={
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/5 text-zinc-300">
              <Info className="w-3.5 h-3.5" />
               Nisha Tunez 1.0.0
            </span>
          }
        />
      </Section>
    </div>
  );
};
