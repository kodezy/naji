import { MINUS, type Tone } from "@/shared/format/signed";
import type { Locale } from "@/shared/i18n/locale";

const cache = new Map<Locale, Intl.NumberFormat>();

export function formatPercent(value: string, locale: Locale): { text: string; tone: Tone } {
  const formatter = percentFormatter(locale);
  const negative = value.startsWith("-");
  const body = formatter.format(Number(negative ? value.slice(1) : value));
  const text = `${body}%`;

  if (body === formatter.format(0)) {
    return { text, tone: "neutral" };
  }

  return negative ? { text: `${MINUS}${text}`, tone: "loss" } : { text, tone: "profit" };
}

function percentFormatter(locale: Locale): Intl.NumberFormat {
  const cached = cache.get(locale);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  cache.set(locale, formatter);

  return formatter;
}
