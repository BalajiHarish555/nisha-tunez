import React, { useEffect, useState } from "react";

const MANDALA_STORAGE_KEY = "yazh_isai_show_mandala_v1";
const MANDALA_EVENT = "yazh-isai:mandala-updated";

export function getInitialMandala(): boolean {
  try {
    const raw = window.localStorage.getItem(MANDALA_STORAGE_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export function setStoredMandala(next: boolean): void {
  try {
    window.localStorage.setItem(MANDALA_STORAGE_KEY, String(next));
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent<boolean>(MANDALA_EVENT, { detail: next }));
}

export function useShowMandala() {
  const [showMandala, setShowMandalaState] = useState<boolean>(() =>
    typeof window === "undefined" ? true : getInitialMandala()
  );

  useEffect(() => {
    const onCustom = (e: Event) => {
      const val = (e as CustomEvent<boolean>).detail;
      if (typeof val === "boolean") setShowMandalaState(val);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === MANDALA_STORAGE_KEY && e.newValue !== null) {
        setShowMandalaState(e.newValue === "true");
      }
    };
    window.addEventListener(MANDALA_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(MANDALA_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setShowMandala = (value: boolean | ((prev: boolean) => boolean)) => {
    setShowMandalaState((prev) => {
      const next = typeof value === "function" ? value(prev) : value;
      setStoredMandala(next);
      return next;
    });
  };

  return { showMandala, setShowMandala };
}
