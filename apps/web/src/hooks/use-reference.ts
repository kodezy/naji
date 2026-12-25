import {
  REFERENCE_SEARCH_MIN_LENGTH,
  type ReferenceGame,
  type ReferenceItem,
  type ReferenceServer,
  type ReferenceService,
  referenceGameSchema,
  referenceItemSchema,
  referenceServerSchema,
  referenceServiceSchema,
} from "@naji/schemas";
import { queryOptions, type UseQueryResult, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { z } from "zod";

import { useGames } from "@/hooks/use-catalog";
import { apiFetch } from "@/shared/api/client";
import type { Suggestion } from "@/shared/reference/suggestions";

const STALE_TIME_MS = 5 * 60_000;
const SEARCH_DELAY_MS = 200;

export type SuggestionKind = "items" | "servers" | "services";

export type Suggestions = { suggestions: Suggestion[]; failed: boolean; loading: boolean };

type GameId = string | null | undefined;

export const useReferenceGames = (): UseQueryResult<ReferenceGame[]> =>
  useQuery(listOptions("games", referenceGameSchema));

export const useReferenceServers = (gameId: GameId): UseQueryResult<ReferenceServer[]> =>
  useQuery({ ...listOptions(`games/${gameId}/servers`, referenceServerSchema), enabled: Boolean(gameId) });

export function useReferenceGameId(gameId: string): string | null {
  return useGames().data?.find(({ id }) => id === gameId)?.referenceId ?? null;
}

export function useSuggestions(kind: SuggestionKind, gameId: GameId, typed: string): Suggestions {
  const items = useItemSearch(kind === "items" ? gameId : null, typed);
  const servers = useReferenceServers(kind === "servers" ? gameId : null);
  const services = useReferenceServices(kind === "services" ? gameId : null);

  if (kind === "items") {
    return items;
  }

  const suggestions =
    kind === "servers"
      ? (servers.data ?? []).map(({ id, name }) => ({ id, names: { "en-US": name, "pt-BR": null } }))
      : (services.data ?? []);
  const { isError, isLoading } = kind === "servers" ? servers : services;

  return { suggestions, failed: isError, loading: isLoading };
}

const useReferenceServices = (gameId: GameId): UseQueryResult<ReferenceService[]> =>
  useQuery({ ...listOptions(`games/${gameId}/services`, referenceServiceSchema), enabled: Boolean(gameId) });

function useItemSearch(gameId: GameId, typed: string): Suggestions {
  const settled = useSettled(typed);
  const searchable = Boolean(gameId) && typed.length >= REFERENCE_SEARCH_MIN_LENGTH;
  const { data, isError, isFetching } = useQuery({
    ...itemOptions(gameId, settled),
    enabled: searchable && settled.length >= REFERENCE_SEARCH_MIN_LENGTH,
    placeholderData: (previous, query) => (query?.queryKey[1] === gameId ? previous : undefined),
  });

  return {
    suggestions: searchable ? (data ?? []) : [],
    failed: searchable && isError,
    loading: searchable && (settled !== typed || isFetching),
  };
}

function itemOptions(gameId: GameId, q: string) {
  return queryOptions({
    queryKey: ["reference-items", gameId, q],
    queryFn: async ({ signal }): Promise<ReferenceItem[]> =>
      referenceItemSchema
        .array()
        .parse(
          await apiFetch<unknown>(`/api/reference/games/${gameId}/items?${new URLSearchParams({ q })}`, { signal }),
        ),
    staleTime: STALE_TIME_MS,
  });
}

function listOptions<T>(path: string, schema: z.ZodType<T>) {
  return queryOptions({
    queryKey: ["reference", path],
    queryFn: async () => schema.array().parse(await apiFetch<unknown>(`/api/reference/${path}`)),
    staleTime: STALE_TIME_MS,
  });
}

export function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), SEARCH_DELAY_MS);

    return () => clearTimeout(timer);
  }, [value]);

  return settled;
}
