import type { TransactionDto } from "@naji/schemas";

export type RecordDisplay = {
  name: string;
  total: string | null;
  profit: string | null;
};

export function recordDisplay(item: TransactionDto): RecordDisplay {
  if (item.recordKind === "SERVICE") {
    return { name: item.serviceType.name, total: item.total, profit: item.profit };
  }

  return { name: item.asset.name, total: item.total, profit: item.profit };
}
