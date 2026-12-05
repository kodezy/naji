import { endOfMonth, format, parse, startOfMonth, startOfYear, subDays, subMonths } from "date-fns";

const DISPLAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const ISO_FORMAT = "yyyy-MM-dd";

export type PeriodPreset = {
  id: "last7" | "last30" | "thisMonth" | "lastMonth" | "ytd";
  label: string;
  from: string;
  to: string;
};

export function toIsoDate(date: Date): string {
  return format(date, ISO_FORMAT);
}

export function parseIsoDate(value: string): Date {
  return parse(value, ISO_FORMAT, new Date());
}

export function formatDate(value: string): string {
  return DISPLAY.format(new Date(`${value}T00:00:00Z`));
}

export function periodPresets(today: Date): PeriodPreset[] {
  const lastMonth = subMonths(today, 1);

  return [
    { id: "last7", label: "Last 7 days", from: toIsoDate(subDays(today, 6)), to: toIsoDate(today) },
    { id: "last30", label: "Last 30 days", from: toIsoDate(subDays(today, 29)), to: toIsoDate(today) },
    { id: "thisMonth", label: "This month", from: toIsoDate(startOfMonth(today)), to: toIsoDate(endOfMonth(today)) },
    {
      id: "lastMonth",
      label: "Last month",
      from: toIsoDate(startOfMonth(lastMonth)),
      to: toIsoDate(endOfMonth(lastMonth)),
    },
    { id: "ytd", label: "Year to date", from: toIsoDate(startOfYear(today)), to: toIsoDate(today) },
  ];
}
