import type { SortOrder } from "@naji/schemas";

import type { SortState } from "@/hooks/use-table-sort";

export type CommunitySortKey = "name" | "members" | "bought" | "sold" | "transactions" | "profit" | "lastTransaction";

export const COMMUNITY_SORT_ORDERS: Record<CommunitySortKey, SortOrder> = {
  name: "asc",
  members: "desc",
  bought: "desc",
  sold: "desc",
  transactions: "desc",
  profit: "desc",
  lastTransaction: "desc",
};

export const DEFAULT_COMMUNITY_SORT: SortState<CommunitySortKey> = { key: "name", order: "asc" };
