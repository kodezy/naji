import { endOfMonth, format, parse, startOfMonth, startOfYear, subDays, subMonths } from "date-fns";

import type { Locale } from "@/shared/i18n/locale";

const ISO_FORMAT = "yyyy-MM-dd";

const dateCache = new Map<Locale, Intl.DateTimeFormat>();
const dateTimeCache = new Map<Locale, Intl.DateTimeFormat>();

export type PeriodPreset = {
  id: "last7" | "last30" | "thisMonth" | "lastMonth" | "ytd";
  from: string;
  to: string;
};

function dateFormatter(locale: Locale): Intl.DateTimeFormat {
  const cached = dateCache.get(locale);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });

  dateCache.set(locale, formatter);

  return formatter;
}

function dateTimeFormatter(locale: Locale): Intl.DateTimeFormat {
  const cached = dateTimeCache.get(locale);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: locale === "en-US" ? "numeric" : "2-digit",
    minute: "2-digit",
    hour12: locale === "en-US",
    ...(locale === "pt-BR" ? { hourCycle: "h23" as const } : {}),
    timeZone: "UTC",
  });

  dateTimeCache.set(locale, formatter);

  return formatter;
}

function plain(text: string): string {
  return text.replaceAll(",", "").replaceAll("\u00a0", " ").replaceAll("\u202f", " ").replaceAll("  ", " ").trim();
}

export function toIsoDate(date: Date): string {
  return format(date, ISO_FORMAT);
}

export function toIsoDateTime(date: Date): string {
  return `${toIsoDate(date)}T${format(date, "HH:mm")}`;
}

export function parseIsoDate(value: string): Date {
  return parse(value.slice(0, 10), ISO_FORMAT, new Date());
}

export function formatDate(value: string, locale: Locale): string {
  return dateFormatter(locale).format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
}

export function formatDateTime(value: string, locale: Locale): string {
  return plain(dateTimeFormatter(locale).format(new Date(`${value}:00.000Z`)));
}

export function periodPresets(today: Date): PeriodPreset[] {
  const lastMonth = subMonths(today, 1);

  return [
    { id: "last7", from: toIsoDate(subDays(today, 6)), to: toIsoDate(today) },
    { id: "last30", from: toIsoDate(subDays(today, 29)), to: toIsoDate(today) },
    { id: "thisMonth", from: toIsoDate(startOfMonth(today)), to: toIsoDate(endOfMonth(today)) },
    {
      id: "lastMonth",
      from: toIsoDate(startOfMonth(lastMonth)),
      to: toIsoDate(endOfMonth(lastMonth)),
    },
    { id: "ytd", from: toIsoDate(startOfYear(today)), to: toIsoDate(today) },
  ];
}
