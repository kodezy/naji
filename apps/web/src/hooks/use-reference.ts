import { type ReferenceGame, type ReferenceServer, referenceGameSchema, referenceServerSchema } from "@naji/schemas";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { z } from "zod";

import { apiFetch } from "@/shared/api/client";

const STALE_TIME_MS = 5 * 60_000;

export const useReferenceGames = (): UseQueryResult<ReferenceGame[]> => useReferenceList("games", referenceGameSchema);

export const useReferenceServers = (gameId: string | null | undefined): UseQueryResult<ReferenceServer[]> =>
  useReferenceList(`games/${gameId}/servers`, referenceServerSchema, Boolean(gameId));

function useReferenceList<T>(path: string, schema: z.ZodType<T>, enabled = true): UseQueryResult<T[]> {
  return useQuery({
    queryKey: ["reference", path],
    queryFn: async () => schema.array().parse(await apiFetch<unknown>(`/api/reference/${path}`)),
    enabled,
    staleTime: STALE_TIME_MS,
  });
}
