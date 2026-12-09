import type { Prisma } from "@naji/database";

import { endOfIsoDate, fromIsoDate } from "../date/iso-date.js";

export function dateRange(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) {
    return undefined;
  }

  return {
    gte: from ? fromIsoDate(from) : undefined,
    lte: to ? endOfIsoDate(to) : undefined,
  };
}
