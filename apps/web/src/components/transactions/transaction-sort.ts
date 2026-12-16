import type { SortOrder, TransactionSort } from "@naji/schemas";

import type { SortState } from "@/hooks/use-table-sort";

export const TRANSACTION_SORT_ORDERS: Record<TransactionSort, SortOrder> = {
  occurredOn: "desc",
  type: "asc",
  asset: "asc",
  game: "asc",
  account: "asc",
  server: "asc",
  customer: "asc",
  quantity: "desc",
  unitPrice: "desc",
  total: "desc",
  profit: "desc",
};

export const DEFAULT_TRANSACTION_SORT: SortState<TransactionSort> = { key: "occurredOn", order: "desc" };
