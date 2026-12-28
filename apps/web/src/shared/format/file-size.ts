import type { Locale } from "@/shared/i18n/locale";

const KILOBYTE = 1024;
export const MEGABYTE = KILOBYTE * KILOBYTE;

export function formatFileSize(bytes: number, locale: Locale): string {
  if (bytes >= MEGABYTE) {
    return unit(bytes / MEGABYTE, "megabyte", locale);
  }

  if (bytes >= KILOBYTE) {
    return unit(bytes / KILOBYTE, "kilobyte", locale);
  }

  return unit(bytes, "byte", locale);
}

function unit(value: number, name: "byte" | "kilobyte" | "megabyte", locale: Locale): string {
  return new Intl.NumberFormat(locale, { style: "unit", unit: name, maximumFractionDigits: 1 }).format(value);
}
