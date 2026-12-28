import type { Locale } from "@naji/schemas";
import { useSyncExternalStore } from "react";
import { z } from "zod";

import i18n from "@/shared/i18n/i18n";
import { isLocale, saveLocale } from "@/shared/i18n/locale";
import { withViewTransition } from "@/shared/motion/view-transition";

type Listener = () => void;

const listeners = new Set<Listener>();

let current: Locale = isLocale(i18n.language) ? i18n.language : "en-US";

export function getLocale(): Locale {
  return current;
}

export function setLocale(locale: Locale): void {
  withViewTransition("locale", () => {
    applyLocale(locale);
  });
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function applyZodLocale(locale: Locale): void {
  z.config(locale === "pt-BR" ? z.locales.pt() : z.locales.en());
}

function applyLocale(locale: Locale): void {
  current = locale;
  void i18n.changeLanguage(locale);
  applyZodLocale(locale);

  document.documentElement.lang = locale;

  saveLocale(locale);
  emit();
}

function subscribeLocale(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

applyZodLocale(current);
