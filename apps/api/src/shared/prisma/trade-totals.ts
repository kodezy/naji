import type { Prisma } from "@naji/database";

import type { TradeGroup } from "../money/trade-summary.js";
import type { DateRange } from "./date-range.js";
import { recognizedRecords, recordType } from "./recognized.js";

export type CustomerTradeGroup = TradeGroup & { customerId: string | null };

export async function tradeTotals(
  prisma: Pick<Prisma.TransactionClient, "transaction">,
  userId: string,
  customerIds: string[],
  period?: DateRange,
): Promise<CustomerTradeGroup[]> {
  const groups = await prisma.transaction.groupBy({
    by: ["customerId", "type"],
    where: { userId, AND: [recognizedRecords], customerId: { in: customerIds }, occurredOn: period },
    _count: { _all: true },
    _sum: { total: true, profit: true },
    _max: { occurredOn: true },
  });

  return groups.map((group) => ({
    customerId: group.customerId,
    type: recordType(group.type),
    count: group._count._all,
    total: group._sum.total,
    profit: group._sum.profit,
    lastOn: group._max.occurredOn,
  }));
}
