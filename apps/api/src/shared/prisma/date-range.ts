import type { Prisma } from "@naji/database";

export function dateRange(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) {
    return undefined;
  }

  return {
    gte: from ? new Date(`${from}T00:00:00Z`) : undefined,
    lte: to ? new Date(`${to}T00:00:00Z`) : undefined,
  };
}
