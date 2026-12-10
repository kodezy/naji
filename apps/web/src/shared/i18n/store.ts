import { useSyncExternalStore } from "react";

import i18n from "./i18n";
import { isLocale, type Locale, saveLocale } from "./locale";

type Listener = () => void;

const listeners = new Set<Listener>();

let current: Locale = isLocale(i18n.language) ? i18n.language : "en-US";

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getLocale(): Locale {
  return current;
}

export function setLocale(locale: Locale): void {
  current = locale;
  void i18n.changeLanguage(locale);

  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }

  saveLocale(locale);
  emit();
}

export function subscribeLocale(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}
