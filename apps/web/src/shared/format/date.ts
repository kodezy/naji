import { endOfMonth, format, parse, startOfMonth, startOfYear, subDays, subMonths } from "date-fns";

const DISPLAY = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});
const DISPLAY_MINUTE = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});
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

export function toIsoDateTime(date: Date): string {
  return `${toIsoDate(date)}T${format(date, "HH:mm")}`;
}

export function parseIsoDate(value: string): Date {
  return parse(value.slice(0, 10), ISO_FORMAT, new Date());
}

export function formatDate(value: string): string {
  return DISPLAY.format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
}

export function formatDateTime(value: string): string {
  return DISPLAY_MINUTE.format(new Date(`${value}:00.000Z`)).replace(",", "");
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
