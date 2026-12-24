import {
  differenceInCalendarDays,
  endOfMonth,
  format,
  min,
  parse,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
} from "date-fns";

import type { Locale } from "@/shared/i18n/locale";

const ISO_FORMAT = "yyyy-MM-dd";

const dateCache = new Map<Locale, Intl.DateTimeFormat>();
const dateTimeCache = new Map<Locale, Intl.DateTimeFormat>();

export type Period = { from: string; to: string };

type PeriodPreset = Period & { id: "last7" | "last30" | "thisMonth" | "lastMonth" | "ytd" };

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

export function formatShortPeriod({ from, to }: Period, locale: Locale, withYear: boolean): string {
  const formatter = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  });

  return formatter
    .formatRange(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`))
    .replaceAll(" de ", " ")
    .replaceAll(".", "")
    .replace(/\s–\s/, " – ")
    .replace(/\b(\d{1,2}) – (\d)/, "$1–$2");
}

export function previousPeriod({ from, to }: Period, today: Date): Period | null {
  const start = parseIsoDate(from);
  const lastDay = parseIsoDate(to);
  const end = min([lastDay, parseIsoDate(toIsoDate(today))]);

  if (end < start) {
    return null;
  }

  if (from === toIsoDate(startOfMonth(start)) && to === toIsoDate(endOfMonth(start))) {
    const month = subMonths(start, 1);

    return { from: toIsoDate(month), to: toIsoDate(end < lastDay ? subMonths(end, 1) : endOfMonth(month)) };
  }

  const days = differenceInCalendarDays(end, start) + 1;

  return { from: toIsoDate(subDays(start, days)), to: toIsoDate(subDays(start, 1)) };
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
