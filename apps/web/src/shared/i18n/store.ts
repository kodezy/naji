import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { z } from "zod";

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

function applyZodLocale(locale: Locale): void {
  z.config(locale === "pt-BR" ? z.locales.pt() : z.locales.en());
}

function applyLocale(locale: Locale): void {
  current = locale;
  void i18n.changeLanguage(locale);
  applyZodLocale(locale);

  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }

  saveLocale(locale);
  emit();
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function canViewTransition(): boolean {
  return typeof document !== "undefined" && typeof document.startViewTransition === "function";
}

export function getLocale(): Locale {
  return current;
}

export function setLocale(locale: Locale): void {
  if (canViewTransition() && !prefersReducedMotion()) {
    document.startViewTransition(() => {
      flushSync(() => {
        applyLocale(locale);
      });
    });

    return;
  }

  applyLocale(locale);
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

applyZodLocale(current);
