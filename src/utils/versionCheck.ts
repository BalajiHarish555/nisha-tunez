import { toast } from '../hooks/useToastStore';
import { useSettingsStore } from '../hooks/useSettingsStore';
import { STRINGS } from '../i18n/strings';

/** Entry hash this page was loaded with (…/assets/index-XXXX.js). */
const loadedHash = () => {
  const el = document.querySelector<HTMLScriptElement>('script[src*="/assets/index-"]');
  const m = el?.src.match(/index-([A-Za-z0-9_-]+)\.js/);
  return m ? m[1] : '';
};

/** Hash of the index.html the server is serving right now. */
const deployedHash = async () => {
  const res = await fetch(`/index.html?cb=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  const m = (await res.text()).match(/\/assets\/index-([A-Za-z0-9_-]+)\.js/);
  return m ? m[1] : null;
};

const anyAudioPlaying = () =>
  [...document.querySelectorAll('audio')].some((a) => !a.paused);

/**
 * Self-heal stale tabs: web browsers can sit on an old bundle for days (open
 * tab, sleeping service worker, back/forward cache). Compare the loaded
 * entry hash with the one the server deploys; reload as soon as nothing is
 * playing, or tell the user an update is waiting until the next visit.
 */
export function initVersionCheck() {
  if (!import.meta.env.PROD) return;
  let checking = false;
  const check = async () => {
    if (checking) return;
    checking = true;
    try {
      const deployed = await deployedHash();
      if (deployed && deployed !== loadedHash()) {
        if (!anyAudioPlaying()) location.reload();
        else {
          const lang = useSettingsStore.getState().lang;
          toast((STRINGS[lang] || STRINGS.en).app_update_ready);
        }
      }
    } catch {
      /* offline — skip, the offline toast already covers connectivity */
    } finally {
      checking = false;
    }
  };
  window.setInterval(check, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void check();
  });
}
