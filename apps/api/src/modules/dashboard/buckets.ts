import type { Granularity } from "@naji/schemas";

const DAY_MS = 86_400_000;
const MAX_DAILY_DAYS = 31;
const MAX_WEEKLY_DAYS = 26 * 7;

export type Buckets = { granularity: Granularity; starts: string[] };

export function bucketsFor(from: string, to: string, granularity?: Granularity): Buckets {
  const chosen = granularity ?? automaticGranularity(from, to);
  const starts: string[] = [];
  const last = bucketStart(to, chosen);

  for (let current = bucketStart(from, chosen); current <= last; current = nextStart(current, chosen)) {
    starts.push(current);
  }

  return { granularity: chosen, starts };
}

export function bucketStart(date: string, granularity: Granularity): string {
  const value = parse(date);

  if (granularity === "month") {
    return format(new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1)));
  }

  if (granularity === "week") {
    const sinceMonday = (value.getUTCDay() + 6) % 7;

    return format(new Date(value.getTime() - sinceMonday * DAY_MS));
  }

  return date;
}

function automaticGranularity(from: string, to: string): Granularity {
  const days = Math.round((parse(to).getTime() - parse(from).getTime()) / DAY_MS) + 1;

  if (days <= MAX_DAILY_DAYS) {
    return "day";
  }

  return days <= MAX_WEEKLY_DAYS ? "week" : "month";
}

function nextStart(start: string, granularity: Granularity): string {
  const value = parse(start);

  if (granularity === "month") {
    return format(new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 1)));
  }

  return format(new Date(value.getTime() + (granularity === "week" ? 7 : 1) * DAY_MS));
}

function parse(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function format(date: Date): string {
  return date.toISOString().slice(0, 10);
}
