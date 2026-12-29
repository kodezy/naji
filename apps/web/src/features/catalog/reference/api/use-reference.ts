import {
  type ReferenceGame,
  type ReferenceServer,
  type ReferenceService,
  referenceAssetPageSchema,
  referenceGameSchema,
  referenceServerSchema,
  referenceServiceSchema,
} from "@naji/schemas";
import {
  infiniteQueryOptions,
  queryOptions,
  type UseQueryResult,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { z } from "zod";

import type { Suggestion } from "@/features/catalog/reference/utils/suggestions";
import { apiFetch } from "@/shared/api/client";
import { useGames } from "@/shared/api/use-collections";

export const REFERENCE_QUERY_KEY = ["reference"] as const;

const STALE_TIME_MS = 5 * 60_000;
const SEARCH_DELAY_MS = 200;

export type SuggestionKind = "assets" | "servers" | "services";

export type Suggestions = {
  suggestions: Suggestion[];
  failed: boolean;
  loading: boolean;
  nextPage?: { after: number; load: () => void } | undefined;
};

type GameId = string | null | undefined;

export const useReferenceGames = (): UseQueryResult<ReferenceGame[]> =>
  useQuery(listOptions("games", referenceGameSchema));

const useReferenceServers = (gameId: GameId): UseQueryResult<ReferenceServer[]> =>
  useQuery({ ...listOptions(`games/${gameId}/servers`, referenceServerSchema), enabled: Boolean(gameId) });

export function useReferenceGameId(gameId: string): string | null {
  return useGames().data?.find(({ id }) => id === gameId)?.referenceId ?? null;
}

export function useSuggestions(kind: SuggestionKind, gameId: GameId, typed: string): Suggestions {
  const assets = useReferenceAssets(kind === "assets" ? gameId : null, typed);
  const servers = useReferenceServers(kind === "servers" ? gameId : null);
  const services = useReferenceServices(kind === "services" ? gameId : null);

  if (kind === "assets") {
    return assets;
  }

  const suggestions = kind === "servers" ? (servers.data ?? []) : (services.data ?? []);
  const { isError, isLoading } = kind === "servers" ? servers : services;

  return { suggestions, failed: isError, loading: isLoading };
}

const useReferenceServices = (gameId: GameId): UseQueryResult<ReferenceService[]> =>
  useQuery({ ...listOptions(`games/${gameId}/services`, referenceServiceSchema), enabled: Boolean(gameId) });

function useReferenceAssets(gameId: GameId, typed: string): Suggestions {
  const settled = useSettled(typed);
  const q = typed && settled;
  const { data, isError, isPending, isFetching, isFetchingNextPage, isPlaceholderData, hasNextPage, fetchNextPage } =
    useInfiniteQuery({
      ...assetOptions(gameId, q),
      enabled: Boolean(gameId),
      placeholderData: (previous, query) => (query?.queryKey[2] === gameId ? previous : undefined),
    });
  const refreshing = isFetching && !isFetchingNextPage;
  const hasMore = hasNextPage && !refreshing && !isPlaceholderData && q === typed;

  return {
    suggestions: data?.pages.flatMap(({ items }) => items) ?? [],
    failed: isError,
    loading: Boolean(gameId) && (isPending || q !== typed || refreshing),
    nextPage:
      data && hasMore ? { after: data.pages.length, load: () => fetchNextPage({ cancelRefetch: false }) } : undefined,
  };
}

function assetOptions(gameId: GameId, q: string) {
  return infiniteQueryOptions({
    queryKey: [...REFERENCE_QUERY_KEY, "assets", gameId, q],
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({ ...(q && { q }), page: String(pageParam) });

      return referenceAssetPageSchema.parse(
        await apiFetch<unknown>(`/api/reference/games/${gameId}/assets?${params}`, { signal }),
      );
    },
    initialPageParam: 1,
    getNextPageParam: ({ nextPage }) => nextPage,
    staleTime: STALE_TIME_MS,
  });
}

function listOptions<T>(path: string, schema: z.ZodType<T>) {
  return queryOptions({
    queryKey: [...REFERENCE_QUERY_KEY, path],
    queryFn: async () => schema.array().parse(await apiFetch<unknown>(`/api/reference/${path}`)),
    staleTime: STALE_TIME_MS,
  });
}

function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), SEARCH_DELAY_MS);

    return () => clearTimeout(timer);
  }, [value]);

  return settled;
}
