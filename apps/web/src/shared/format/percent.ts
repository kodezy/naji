import { MINUS, type Tone } from "@/shared/format/signed";
import type { Locale } from "@/shared/i18n/locale";

const cache = new Map<string, Intl.NumberFormat>();

export function formatPercent(value: string, locale: Locale): { text: string; tone: Tone } {
  const formatter = percentFormatter(locale, 2);
  const negative = value.startsWith("-");
  const body = formatter.format(Number(negative ? value.slice(1) : value));
  const text = `${body}%`;

  if (body === formatter.format(0)) {
    return { text, tone: "neutral" };
  }

  return negative ? { text: `${MINUS}${text}`, tone: "loss" } : { text, tone: "profit" };
}

export function formatWholePercent(value: number, locale: Locale): string {
  return `${percentFormatter(locale, 0).format(value)}%`;
}

function percentFormatter(locale: Locale, decimals: number): Intl.NumberFormat {
  const key = `${locale}:${decimals}`;
  const cached = cache.get(key);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  cache.set(key, formatter);

  return formatter;
}
