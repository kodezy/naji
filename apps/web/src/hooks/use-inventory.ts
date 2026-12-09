import { inventoryItemSchema } from "@naji/schemas";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import type { FilterSearch } from "@/shared/filters/search";

export const INVENTORY_FILTER_KEYS = ["gameId", "accountId", "worldId", "categoryId", "assetId"] as const;

export function useInventory(search: FilterSearch) {
  const params = searchParams(Object.fromEntries(INVENTORY_FILTER_KEYS.map((key) => [key, search[key]])));

  return useQuery({
    queryKey: ["inventory", params.toString()],
    queryFn: async () => inventoryItemSchema.array().parse(await apiFetch<unknown>(`/api/inventory?${params}`)),
    placeholderData: keepPreviousData,
  });
}
