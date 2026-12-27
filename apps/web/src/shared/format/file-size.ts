import type { Locale } from "@/shared/i18n/locale";

const KILOBYTE = 1024;
export const MEGABYTE = KILOBYTE * KILOBYTE;
const GIGABYTE = MEGABYTE * KILOBYTE;

export function formatFileSize(bytes: number, locale: Locale): string {
  if (bytes >= GIGABYTE) {
    return unit(bytes / GIGABYTE, "gigabyte", locale);
  }

  if (bytes >= MEGABYTE) {
    return unit(bytes / MEGABYTE, "megabyte", locale);
  }

  if (bytes >= KILOBYTE) {
    return unit(bytes / KILOBYTE, "kilobyte", locale);
  }

  return unit(bytes, "byte", locale);
}

function unit(value: number, name: "byte" | "kilobyte" | "megabyte" | "gigabyte", locale: Locale): string {
  return new Intl.NumberFormat(locale, { style: "unit", unit: name, maximumFractionDigits: 1 }).format(value);
}
