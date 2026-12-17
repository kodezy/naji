import type { Prisma } from "@naji/database";

const COMPLETED_SERVICE = {
  recordKind: "SERVICE",
  serviceDetail: { is: { status: "COMPLETED" } },
} satisfies Prisma.TransactionWhereInput;

export const assetTrades = { recordKind: "ASSET" } satisfies Prisma.TransactionWhereInput;

export const recognizedRecords = { OR: [assetTrades, COMPLETED_SERVICE] } satisfies Prisma.TransactionWhereInput;

export const recognizedSales = { OR: [{ type: "SELL" }, COMPLETED_SERVICE] } satisfies Prisma.TransactionWhereInput;

export type RecordType = "BUY" | "SELL" | "SERVICE";

export function recordType(type: "BUY" | "SELL" | null): RecordType {
  return type ?? "SERVICE";
}
