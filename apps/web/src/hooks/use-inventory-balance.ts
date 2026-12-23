import { type InventoryBalanceQuery, inventoryBalanceSchema } from "@naji/schemas";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";

export function useInventoryBalance(
  { accountId, assetId, occurredOn, serverId }: Partial<InventoryBalanceQuery>,
  enabled = true,
) {
  const params = searchParams({ accountId, assetId, occurredOn, serverId });

  return useQuery({
    queryKey: ["inventory", "balance", params.toString()],
    queryFn: async () => inventoryBalanceSchema.parse(await apiFetch<unknown>(`/api/inventory/balance?${params}`)),
    enabled: enabled && Boolean(assetId),
  });
}
