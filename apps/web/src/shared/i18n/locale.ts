import type { Locale as DateFnsLocale } from "date-fns";
import { enUS } from "date-fns/locale/en-US";
import { ptBR } from "date-fns/locale/pt-BR";

export type Locale = "pt-BR" | "en-US";

export const LOCALES: readonly Locale[] = ["pt-BR", "en-US"];

export const LOCALE_STORAGE_KEY = "naji.locale";

export const LOCALE_CONFIG: Record<
  Locale,
  {
    label: string;
    currencySymbolCode: "BRL" | "USD";
    weekStartsOn: 0 | 1;
    phoneCountry: "BR" | "US";
    dateFnsLocale: DateFnsLocale;
  }
> = {
  "pt-BR": {
    label: "Português (Brasil)",
    currencySymbolCode: "BRL",
    weekStartsOn: 1,
    phoneCountry: "BR",
    dateFnsLocale: ptBR,
  },
  "en-US": {
    label: "English (US)",
    currencySymbolCode: "USD",
    weekStartsOn: 0,
    phoneCountry: "US",
    dateFnsLocale: enUS,
  },
};

export function isLocale(value: string | null | undefined): value is Locale {
  return LOCALES.some((locale) => locale === value);
}

export function resolveLocale(languages: readonly string[], saved: string | null): Locale {
  if (isLocale(saved)) {
    return saved;
  }

  for (const language of languages) {
    if (language.toLowerCase().startsWith("pt")) {
      return "pt-BR";
    }
  }

  return "en-US";
}

export function readSavedLocale(): string | null {
  try {
    return localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    return;
  }
}
