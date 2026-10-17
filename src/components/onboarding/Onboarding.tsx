import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Globe } from 'lucide-react';
import { useSettingsStore, MUSIC_LANGUAGES } from '../../hooks/useSettingsStore';
import { useLibraryStore } from '../../hooks/useLibraryStore';
import { useT } from '../../i18n/useT';

export const Onboarding: React.FC = () => {
  const t = useT();
  const [step, setStep] = useState(0);
  const displayName = useSettingsStore((s) => s.displayName);
  const setDisplayName = useSettingsStore((s) => s.setDisplayName);
  const selectedLanguages = useSettingsStore((s) => s.selectedLanguages);
  const toggleSelectedLanguage = useSettingsStore((s) => s.toggleSelectedLanguage);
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
      className="fixed inset-0 z-[200] bg-base/95 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-3xl p-6 md:p-10 shadow-2xl my-auto">
        {/* Progress dots */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === step ? 'w-8 bg-primary' : i < step ? 'w-4 bg-primary/60' : 'w-4 bg-white/15'
              }`}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
              className="space-y-6 text-center"
            >
              <img src="/logo.png" alt="Yazh Isai" className="w-20 h-20 rounded-3xl mx-auto object-cover shadow-2xl" />
              <div className="space-y-2">
                <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{t('ob_welcome_title')}</h1>
                <p className="text-sm md:text-base text-secondary max-w-md mx-auto">{t('ob_welcome_sub')}</p>
              </div>
              <div className="text-left space-y-2 max-w-sm mx-auto">
                <label className="text-sm font-medium text-zinc-100">{t('ob_name_label')}</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && nameOk && setStep(1)}
                  placeholder={t('ob_name_placeholder')}
                  maxLength={40}
                  autoFocus
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 text-base text-primary placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <button
                onClick={() => nameOk && setStep(1)}
                disabled={!nameOk}
                className="w-full max-w-sm py-3.5 bg-white text-black rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-40"
              >
                {t('ob_get_started')}
              </button>
            </motion.div>
          )}

          {/* STEP 1: MUSIC LANGUAGE SELECTION */}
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
                      className={`p-4 rounded-2xl text-left border flex items-center justify-between transition-all ${
                        on
                          ? 'bg-primary/10 border-primary text-primary font-bold shadow-lg'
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

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setStep(0)}
                  className="flex items-center justify-center gap-1.5 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-zinc-200 hover:bg-white/10 transition-all"
                >
                  <ArrowLeft className="w-4 h-4" /> {t('ob_back')}
                </button>
                <button
                  onClick={() => setStep(2)}
                  className="flex-1 py-3 bg-white text-black rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
                >
                  <span>{t('ob_continue')}</span> <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="library"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
              className="space-y-6 text-center"
            >
              <div className="space-y-2">
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{t('ob_library_title')}</h1>
                <p className="text-sm text-secondary max-w-md mx-auto">{t('ob_library_sub')}</p>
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
              <div className="flex gap-2">
                <button
                  onClick={() => setStep(1)}
                  className="flex items-center justify-center gap-1.5 px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-sm text-zinc-200 hover:bg-white/10 transition-all"
                >
                  <ArrowLeft className="w-4 h-4" /> {t('ob_back')}
                </button>
                <button
                  onClick={completeOnboarding}
                  className="flex-1 py-3.5 bg-white text-black rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
                >
                  {t('ob_lets_play')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <button
                onClick={completeOnboarding}
                className="text-xs text-secondary hover:text-white transition-colors inline-flex items-center gap-1"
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
