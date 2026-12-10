import type { Locale } from "@/shared/i18n/locale";

const MINUS = "−";

type Tone = "profit" | "loss" | "neutral";

const cache = new Map<Locale, Intl.NumberFormat>();

function percentFormatter(locale: Locale): Intl.NumberFormat {
  const cached = cache.get(locale);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  cache.set(locale, formatter);

  return formatter;
}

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
