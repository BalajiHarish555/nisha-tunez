import { useCallback } from 'react';
import { STRINGS, StringKey } from './strings';
import { useSettingsStore } from '../hooks/useSettingsStore';

export type Vars = Record<string, string | number>;

/** Turn a missing key like `settings_eq_reset` into readable `Settings Eq Reset`. */
export function humanizeKey(key: string | number): string {
  return String(key)
    .split('_')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/** Reactive translator: re-renders the caller when the language changes.
 *  Identity is stable per language — `t` is safe to list in useEffect /
 *  useCallback dependency arrays without triggering refetch loops. */
export function useT() {
  const lang = useSettingsStore((s) => s.lang);
  return useCallback(
    (key: StringKey, vars?: Vars): string => {
      const dict = STRINGS[lang] || STRINGS.en;
      let text: string = (dict as Record<string, string>)[key] ?? STRINGS.en[key] ?? humanizeKey(key);
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.split(`{${k}}`).join(String(v));
        }
      }
      return text;
    },
    [lang],
  );
}
