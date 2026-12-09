import type { SortOrder, SortState } from "@/hooks/use-table-sort";

export type TransactionSortKey =
  | "occurredOn"
  | "type"
  | "asset"
  | "customer"
  | "quantity"
  | "unitPrice"
  | "total"
  | "profit";

export const TRANSACTION_SORT_ORDERS: Record<TransactionSortKey, SortOrder> = {
  occurredOn: "desc",
  type: "asc",
  asset: "asc",
  customer: "asc",
  quantity: "desc",
  unitPrice: "desc",
  total: "desc",
  profit: "desc",
};

export const DEFAULT_TRANSACTION_SORT: SortState<TransactionSortKey> = { key: "occurredOn", order: "desc" };
