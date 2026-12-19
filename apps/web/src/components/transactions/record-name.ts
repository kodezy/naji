import type { TransactionDto } from "@naji/schemas";

export function recordName(item: TransactionDto): string {
  return item.recordKind === "SERVICE" ? item.name : item.asset.name;
}
