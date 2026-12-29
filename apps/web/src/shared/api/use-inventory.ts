import { inventoryAssetSchema, inventoryQuerySchema } from "@naji/schemas";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import type { FilterSearch } from "@/shared/filters/search";

export const INVENTORY_FILTER_KEYS = inventoryQuerySchema.keyof().options;

export function useInventory(search: FilterSearch, enabled = true) {
  const params = searchParams(Object.fromEntries(INVENTORY_FILTER_KEYS.map((key) => [key, search[key]])));

  return useQuery({
    queryKey: ["inventory", params.toString()],
    queryFn: async () => inventoryAssetSchema.array().parse(await apiFetch<unknown>(`/api/inventory?${params}`)),
    enabled,
    placeholderData: keepPreviousData,
  });
}
