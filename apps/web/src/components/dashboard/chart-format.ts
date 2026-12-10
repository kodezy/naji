import type { Granularity } from "@naji/schemas";

import { formatAxisMoney, formatMoney, formatSigned } from "@/shared/format/money";
import { formatPercent } from "@/shared/format/percent";

export const CHART_HEIGHT_CLASS = "h-64 w-full aspect-auto";
export const CHART_DRAW = { animationDuration: 700, animationEasing: "cubic-bezier(0.22, 1, 0.36, 1)" } as const;
export const CHART_DRAW_STAGGER_MS = 100;
export const MOBILE_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 };
export const DESKTOP_MARGIN = { top: 8, right: 72, bottom: 0, left: 0 };

export function formatTick(start: string, granularity: Granularity): string {
  const [year, month, day] = start.split("-");

  return granularity === "month" ? `${month}/${year?.slice(2)}` : `${day}/${month}`;
}

export function formatBucketLabel(start: string, granularity: Granularity): string {
  const [year, month, day] = start.split("-");

  if (granularity === "month") {
    return `${month}/${year}`;
  }

  return granularity === "week" ? `Week of ${day}/${month}/${year}` : `${day}/${month}/${year}`;
}

export function axisMoney(value: number): string {
  return formatAxisMoney(value);
}

export function tooltipMoney(value: number): string {
  return formatMoney(value.toFixed(2));
}

export function tooltipSigned(value: number): string {
  return formatSigned(value.toFixed(2)).text;
}

export function axisPercent(value: number): string {
  return formatPercent(value.toFixed(2)).text;
}

export function tooltipPercent(value: number | null): string {
  return value === null || Number.isNaN(value) ? "—" : formatPercent(value.toFixed(2)).text;
}
