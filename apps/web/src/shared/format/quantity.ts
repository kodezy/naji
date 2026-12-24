import type { Locale } from "@/shared/i18n/locale";

const cache = new Map<Locale, Intl.NumberFormat>();

export function formatQuantity(value: number, locale: Locale): string {
  return quantityFormatter(locale).format(value);
}

function quantityFormatter(locale: Locale): Intl.NumberFormat {
  const cached = cache.get(locale);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

  cache.set(locale, formatter);

  return formatter;
}
