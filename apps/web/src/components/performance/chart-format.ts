import type { Granularity } from "@naji/schemas";

import { formatDate, formatDateTime } from "@/shared/format/date";
import { formatAxisMoney, formatMoney, formatSigned } from "@/shared/format/money";
import { formatPercent } from "@/shared/format/percent";
import i18n from "@/shared/i18n/i18n";
import type { Locale } from "@/shared/i18n/locale";
import { ARRIVAL_EASE } from "@/shared/motion/ease";

export const CHART_HEIGHT_CLASS = "h-64 w-full aspect-auto";
export const CHART_DRAW = {
  animationDuration: 700,
  animationEasing: `cubic-bezier(${ARRIVAL_EASE[0]},${ARRIVAL_EASE[1]},${ARRIVAL_EASE[2]},${ARRIVAL_EASE[3]})`,
} as const;
export const CHART_DRAW_STAGGER_MS = 100;
export const MOBILE_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 };
export const DESKTOP_MARGIN = { top: 8, right: 72, bottom: 0, left: 0 };

const hourlyTickFormatters = {
  "pt-BR": new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }),
  "en-US": new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  }),
};

export function formatTick(start: string, granularity: Granularity, locale: Locale): string {
  if (granularity === "hour") {
    return hourlyTickFormatters[locale].format(new Date(`${start}:00Z`));
  }

  const [year, month, day] = start.split("-");

  if (granularity === "month") {
    return `${month}/${year?.slice(2)}`;
  }

  return locale === "en-US" ? `${month}/${day}` : `${day}/${month}`;
}

export function formatBucketLabel(start: string, granularity: Granularity, locale: Locale): string {
  if (granularity === "hour") {
    return formatDateTime(start, locale);
  }

  const [year, month] = start.split("-");

  if (granularity === "month") {
    return `${month}/${year}`;
  }

  const date = formatDate(start, locale);

  return granularity === "week" ? i18n.t("bucket.week", { ns: "performance", date }) : date;
}

export function axisMoney(value: number, locale: Locale): string {
  return formatAxisMoney(value, locale);
}

export function tooltipMoney(value: number, locale: Locale): string {
  return formatMoney(value.toFixed(2), locale);
}

export function tooltipSigned(value: number, locale: Locale): string {
  return formatSigned(value.toFixed(2), locale).text;
}

export function axisPercent(value: number, locale: Locale): string {
  return formatPercent(value.toFixed(2), locale).text;
}

export function tooltipPercent(value: number | null, locale: Locale): string {
  return value === null || Number.isNaN(value) ? "—" : formatPercent(value.toFixed(2), locale).text;
}
