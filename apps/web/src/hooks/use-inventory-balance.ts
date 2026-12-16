import { type InventoryBalanceQuery, inventoryBalanceSchema } from "@naji/schemas";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";

export function useInventoryBalance({ accountId, assetId, serverId }: Partial<InventoryBalanceQuery>) {
  const params = searchParams({ accountId, assetId, serverId });

  return useQuery({
    queryKey: ["inventory", "balance", params.toString()],
    queryFn: async () => inventoryBalanceSchema.parse(await apiFetch<unknown>(`/api/inventory/balance?${params}`)),
    enabled: Boolean(assetId),
  });
}
