import {
  type Account,
  type Asset,
  accountSchema,
  assetSchema,
  type Category,
  type Customer,
  categorySchema,
  customerSchema,
  type Game,
  gameSchema,
  type Server,
  serverSchema,
} from "@naji/schemas";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { z } from "zod";

import { apiFetch } from "@/shared/api/client";

const STALE_TIME_MS = 60_000;

export const useGames = (): UseQueryResult<Game[]> => useCollection("games", gameSchema);
export const useAccounts = (): UseQueryResult<Account[]> => useCollection("accounts", accountSchema);
export const useServers = (): UseQueryResult<Server[]> => useCollection("servers", serverSchema);
export const useCategories = (): UseQueryResult<Category[]> => useCollection("categories", categorySchema);
export const useAssets = (): UseQueryResult<Asset[]> => useCollection("assets", assetSchema);
export const useCustomers = (): UseQueryResult<Customer[]> => useCollection("customers", customerSchema);

function useCollection<T>(key: string, schema: z.ZodType<T>): UseQueryResult<T[]> {
  return useQuery({
    queryKey: [key],
    queryFn: async () => schema.array().parse(await apiFetch<unknown>(`/api/${key}`)),
    staleTime: STALE_TIME_MS,
  });
}
