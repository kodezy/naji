import { type BalanceQuery, balanceSchema } from "@naji/schemas";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";

export function useStockBalance({ accountId, assetId, worldId }: Partial<BalanceQuery>) {
  const params = searchParams({ accountId, assetId, worldId });

  return useQuery({
    queryKey: ["stocks", "balance", params.toString()],
    queryFn: async () => balanceSchema.parse(await apiFetch<unknown>(`/api/stocks/balance?${params}`)),
    enabled: Boolean(accountId && assetId),
  });
}
