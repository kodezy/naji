import { type BalanceQuery, balanceSchema } from "@naji/schemas";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

export function useStockBalance(query: Partial<BalanceQuery>) {
  const { accountId, assetId, worldId } = query;
  const params = new URLSearchParams();

  if (accountId) {
    params.set("accountId", accountId);
  }

  if (assetId) {
    params.set("assetId", assetId);
  }

  if (worldId) {
    params.set("worldId", worldId);
  }

  return useQuery({
    queryKey: ["stocks", "balance", params.toString()],
    queryFn: async () => balanceSchema.parse(await apiFetch<unknown>(`/api/stocks/balance?${params}`)),
    enabled: Boolean(accountId && assetId),
  });
}
