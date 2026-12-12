import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Globe, Sparkles, Music, Sliders } from 'lucide-react';
import { useSettingsStore, MUSIC_LANGUAGES } from '../../hooks/useSettingsStore';
import { useLibraryStore } from '../../hooks/useLibraryStore';
import { useT } from '../../i18n/useT';

const POPULAR_MOODS = ['Chill', 'Energy', 'Melody', 'Devotional', 'Cinematic', 'Romantic', 'Workout', 'Sad'];
const POPULAR_COMPOSERS = ['Ilaiyaraaja', 'A.R. Rahman', 'Anirudh', 'Yuvan Shankar Raja', 'Harris Jayaraj', 'Santhosh Narayanan'];

export const Onboarding: React.FC = () => {
  const t = useT();
  const [step, setStep] = useState(0);
  const displayName = useSettingsStore((s) => s.displayName);
  const setDisplayName = useSettingsStore((s) => s.setDisplayName);
  const selectedLanguages = useSettingsStore((s) => s.selectedLanguages);
  const toggleSelectedLanguage = useSettingsStore((s) => s.toggleSelectedLanguage);
  const favoriteMoods = useSettingsStore((s) => s.favoriteMoods);
  const toggleFavoriteMood = useSettingsStore((s) => s.toggleFavoriteMood);
  const favoriteComposers = useSettingsStore((s) => s.favoriteComposers);
  const toggleFavoriteComposer = useSettingsStore((s) => s.toggleFavoriteComposer);
  const hiFi = useSettingsStore((s) => s.hiFi);
  const setHiFi = useSettingsStore((s) => s.setHiFi);
  const studioMasterUpscaler = useSettingsStore((s) => s.studioMasterUpscaler);
  const setStudioMasterUpscaler = useSettingsStore((s) => s.setStudioMasterUpscaler);
  const completeOnboarding = useSettingsStore((s) => s.completeOnboarding);
  const addLocalFiles = useLibraryStore((s) => s.addLocalFiles);

  const [localCount, setLocalCount] = useState(0);
  const nameOk = displayName.trim().length > 0;

  const handleFiles = (list: FileList | null) => {
    if (!list) return;
    const added = addLocalFiles([...list]);
    setLocalCount((n) => n + added.length);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] bg-base/95 backdrop-blur-2xl flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-xl bg-surface border border-border rounded-3xl p-6 md:p-10 shadow-2xl my-auto">
        {/* Progress dots */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === step ? 'w-8 bg-primary' : i < step ? 'w-4 bg-primary/60' : 'w-4 bg-white/15'
              }`}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* STEP 0: WELCOME & NAME */}
          {step === 0 && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
              className="space-y-6 text-center"
            >
              <div className="relative inline-block">
                <div className="absolute -inset-2 bg-gradient-to-r from-primary/50 to-purple-600/50 rounded-3xl blur-xl opacity-70 animate-pulse" />
                <img src="/logo.png" alt="Nisha Tunez" className="relative w-24 h-24 rounded-3xl mx-auto object-contain bg-surface p-1.5 shadow-2xl border border-white/20" />
              </div>
              <div className="space-y-2">
                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-primary">Welcome to Nisha Tunez</h1>
                <p className="text-sm md:text-base text-secondary max-w-md mx-auto">Your ultimate high-fidelity cinematic music platform with 24-bit lossless FLAC streaming and AI audio enhancement.</p>
              </div>
              <div className="text-left space-y-2 max-w-sm mx-auto pt-2">
                <label className="text-xs font-bold uppercase tracking-wider text-secondary">{t('ob_name_label')}</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && nameOk && setStep(1)}
                  placeholder={t('ob_name_placeholder')}
                  maxLength={40}
                  autoFocus
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3.5 text-base text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-primary/50 shadow-inner"
                />
              </div>
              <button
                onClick={() => nameOk && setStep(1)}
                disabled={!nameOk}
                className="w-full max-w-sm py-4 bg-primary text-black rounded-2xl text-sm font-bold hover:opacity-90 transition-opacity disabled:opacity-40 shadow-lg cursor-pointer"
              >
                {t('ob_get_started')}
              </button>
            </motion.div>
          )}

          {/* STEP 1: MUSIC LANGUAGES */}
          {step === 1 && (
            <motion.div
              key="languages"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              <div className="text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <Globe className="w-6 h-6 text-primary" />
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{t('ob_lang_title')}</h1>
                <p className="text-sm text-secondary">{t('ob_lang_sub')}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 py-2">
                {MUSIC_LANGUAGES.map((langItem) => {
                  const on = selectedLanguages.includes(langItem.id);
                  return (
                    <button
                      key={langItem.id}
                      onClick={() => toggleSelectedLanguage(langItem.id)}
                      className={`p-4 rounded-2xl text-left border flex items-center justify-between transition-all cursor-pointer ${
                        on
                          ? 'bg-primary/15 border-primary text-primary font-bold shadow-lg scale-[1.02]'
                          : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-xl">{langItem.flag}</span>
                        <span className="text-sm font-medium">{langItem.name}</span>
                      </div>
                      {on && <Check className="w-4 h-4 text-primary" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setStep(0)}
                  className="flex items-center justify-center gap-1.5 px-5 py-3.5 bg-white/5 border border-white/10 rounded-2xl text-sm text-zinc-200 hover:bg-white/10 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> {t('ob_back')}
                </button>
                <button
                  onClick={() => setStep(2)}
                  className="flex-1 py-3.5 bg-primary text-black rounded-2xl text-sm font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <span>{t('ob_continue')}</span> <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: VIBES & COMPOSERS */}
          {step === 2 && (
            <motion.div
              key="vibes"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              <div className="text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-primary" />
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Tune Your Vibe & Artists</h1>
                <p className="text-sm text-secondary">Pick your favourite moods and legendary composers for smart curation.</p>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-secondary">Favorite Moods</label>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_MOODS.map((mood) => {
                    const active = favoriteMoods.includes(mood);
                    return (
                      <button
                        key={mood}
                        onClick={() => toggleFavoriteMood(mood)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          active
                            ? 'bg-primary text-black border-primary font-bold shadow-md'
                            : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {mood}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-secondary">Favorite Composers & Artists</label>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_COMPOSERS.map((composer) => {
                    const active = favoriteComposers.includes(composer);
                    return (
                      <button
                        key={composer}
                        onClick={() => toggleFavoriteComposer(composer)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          active
                            ? 'bg-primary text-black border-primary font-bold shadow-md'
                            : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {composer}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setStep(1)}
                  className="flex items-center justify-center gap-1.5 px-5 py-3.5 bg-white/5 border border-white/10 rounded-2xl text-sm text-zinc-200 hover:bg-white/10 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> {t('ob_back')}
                </button>
                <button
                  onClick={() => setStep(3)}
                  className="flex-1 py-3.5 bg-primary text-black rounded-2xl text-sm font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <span>{t('ob_continue')}</span> <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: HI-FI & LOCAL LIBRARY */}
          {step === 3 && (
            <motion.div
              key="hifi_library"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
              className="space-y-6 text-center"
            >
              <div className="text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <Sliders className="w-6 h-6 text-primary" />
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Studio Master & Local Audio</h1>
                <p className="text-sm text-secondary">Enable lossless 24-bit FLAC upscaling or drop local tracks to build your library.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setHiFi(!hiFi)}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    hiFi ? 'bg-primary/15 border-primary text-primary' : 'bg-white/5 border-white/10 text-zinc-400'
                  }`}
                >
                  <div className="font-bold text-sm mb-1">Hi-Fi Lossless</div>
                  <div className="text-xs opacity-80">True FLAC streaming priority</div>
                </button>
                <button
                  onClick={() => setStudioMasterUpscaler(!studioMasterUpscaler)}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    studioMasterUpscaler ? 'bg-primary/15 border-primary text-primary' : 'bg-white/5 border-white/10 text-zinc-400'
                  }`}
                >
                  <div className="font-bold text-sm mb-1">Studio Upscaler</div>
                  <div className="text-xs opacity-80">32-bit floating point DSP</div>
                </button>
              </div>

              <label className="block w-full py-4 bg-white/5 border border-dashed border-white/20 rounded-2xl text-sm font-medium text-zinc-100 hover:bg-white/10 transition-all cursor-pointer">
                📂 {localCount > 0 ? t('ob_files_added', { n: localCount, s: '' }) : t('ob_open_files')}
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac"
                  multiple
                  hidden
                  onChange={(e) => {
                    handleFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep(2)}
                  className="flex items-center justify-center gap-1.5 px-5 py-3.5 bg-white/5 border border-white/10 rounded-2xl text-sm text-zinc-200 hover:bg-white/10 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> {t('ob_back')}
                </button>
                <button
                  onClick={completeOnboarding}
                  className="flex-1 py-3.5 bg-primary text-black rounded-2xl text-sm font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 shadow-xl cursor-pointer"
                >
                  {t('ob_lets_play')} <Music className="w-4 h-4 ml-1" />
                </button>
              </div>
              <button
                onClick={completeOnboarding}
                className="text-xs text-secondary hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> {t('ob_skip')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};
