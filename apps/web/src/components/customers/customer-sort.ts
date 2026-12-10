import type { SortOrder } from "@naji/schemas";

import type { SortState } from "@/hooks/use-table-sort";

export type CustomerSortKey = "name" | "bought" | "sold" | "transactions" | "profit" | "lastTransaction";

export const CUSTOMER_SORT_ORDERS: Record<CustomerSortKey, SortOrder> = {
  name: "asc",
  bought: "desc",
  sold: "desc",
  transactions: "desc",
  profit: "desc",
  lastTransaction: "desc",
};

export const DEFAULT_CUSTOMER_SORT: SortState<CustomerSortKey> = { key: "name", order: "asc" };
