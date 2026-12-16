import type { Granularity } from "@naji/schemas";

import { endOfIsoDate, fromIsoDate, toIsoDate, toIsoDateTime } from "../../shared/date/iso-date.js";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const MAX_DAILY_DAYS = 31;
const MAX_WEEKLY_DAYS = 26 * 7;
const INTERVAL_MS = { hour: HOUR_MS, day: DAY_MS, week: 7 * DAY_MS };

type Buckets = { granularity: Granularity; starts: string[] };

export function bucketsFor(from: string, to: string, granularity?: Granularity): Buckets {
  const chosen = granularity ?? automaticGranularity(from, to);
  const starts: string[] = [];
  const last = endOfIsoDate(to).getTime();
  const current = startOfBucket(fromIsoDate(from), chosen);

  while (current.getTime() <= last) {
    starts.push(formatStart(current, chosen));

    if (chosen === "month") {
      current.setUTCMonth(current.getUTCMonth() + 1);
    } else {
      current.setTime(current.getTime() + INTERVAL_MS[chosen]);
    }
  }

  return { granularity: chosen, starts };
}

export function bucketStart(date: Date, granularity: Granularity): string {
  return formatStart(startOfBucket(date, granularity), granularity);
}

function startOfBucket(date: Date, granularity: Granularity): Date {
  const start = new Date(date);

  if (granularity === "hour") {
    start.setUTCMinutes(0, 0, 0);

    return start;
  }

  start.setUTCHours(0, 0, 0, 0);

  if (granularity === "month") {
    start.setUTCDate(1);
  }

  if (granularity === "week") {
    const sinceMonday = (start.getUTCDay() + 6) % 7;

    start.setUTCDate(start.getUTCDate() - sinceMonday);
  }

  return start;
}

function formatStart(date: Date, granularity: Granularity): string {
  return granularity === "hour" ? toIsoDateTime(date) : toIsoDate(date);
}

function automaticGranularity(from: string, to: string): Granularity {
  const days = Math.round((fromIsoDate(to).getTime() - fromIsoDate(from).getTime()) / DAY_MS) + 1;

  if (days <= MAX_DAILY_DAYS) {
    return "day";
  }

  return days <= MAX_WEEKLY_DAYS ? "week" : "month";
}
