import type { Prisma } from "@naji/database";

type AssetColumns = {
  stockId: string;
  assetId: string;
  type: "BUY" | "SELL";
  quantity: bigint;
  total: Prisma.Decimal;
  balanceQuantity: bigint;
  balanceCost: Prisma.Decimal;
};

type StoredTransaction = { id: string; recordKind: "ASSET" | "SERVICE" } & {
  [Column in keyof AssetColumns]: AssetColumns[Column] | null;
};

export type AssetTrade<Row extends StoredTransaction> = Omit<Row, keyof AssetColumns> & AssetColumns;

export function assetTrade<Row extends StoredTransaction>(row: Row): AssetTrade<Row> {
  const { stockId, assetId, type, quantity, total, balanceQuantity, balanceCost } = row;

  if (
    row.recordKind !== "ASSET" ||
    stockId === null ||
    assetId === null ||
    type === null ||
    quantity === null ||
    total === null ||
    balanceQuantity === null ||
    balanceCost === null
  ) {
    throw new Error(`Transaction ${row.id} is not an asset trade`);
  }

  return { ...row, stockId, assetId, type, quantity, total, balanceQuantity, balanceCost };
}

export function assetTrades<Row extends StoredTransaction>(rows: Row[]): AssetTrade<Row>[] {
  return rows.filter(({ recordKind }) => recordKind === "ASSET").map((row) => assetTrade(row));
}
