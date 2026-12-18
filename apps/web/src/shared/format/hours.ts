import type { Locale } from "@/shared/i18n/locale";

const HOURS_INPUT = /^(\d{1,7})(?:[.,](\d{1,2}))?$/;
const MINUTES_PER_HOUR = 60;
const cache = new Map<Locale, Intl.NumberFormat>();

function hoursFormatter(locale: Locale): Intl.NumberFormat {
  const cached = cache.get(locale);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false });

  cache.set(locale, formatter);

  return formatter;
}

export function parseHours(text: string): number | undefined {
  const cleaned = text.trim();

  if (cleaned === "") {
    return undefined;
  }

  const match = HOURS_INPUT.exec(cleaned);

  if (!match) {
    return Number.NaN;
  }

  const hundredths = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));

  return Math.round((hundredths * MINUTES_PER_HOUR) / 100);
}

export function formatHours(minutes: number, locale: Locale): string {
  return hoursFormatter(locale).format(minutes / MINUTES_PER_HOUR);
}
