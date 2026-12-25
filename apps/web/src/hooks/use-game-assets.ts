import { DEFAULT_PAGE_SIZE, type GameAsset, gameAssetPageSchema } from "@naji/schemas";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useAssets } from "@/hooks/use-catalog";
import { useReferenceGameId, useReferenceGames, useSettled } from "@/hooks/use-reference";
import { apiFetch } from "@/shared/api/client";
import { useLocale } from "@/shared/i18n/store";

const STALE_TIME_MS = 60_000;

export function useGameAssets(gameId: string) {
  const locale = useLocale();
  const own = useAssets();
  const ownAssets = (own.data ?? []).filter((asset) => asset.gameId === gameId);
  const referenceGameId = useReferenceGameId(gameId);
  const knownGames = useReferenceGames();
  const isKnown = (knownGames.data ?? []).some(({ id }) => id === referenceGameId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const q = useSettled(search.trim());
  const params = new URLSearchParams({ q, locale, page: String(page), pageSize: String(pageSize) });
  const paged = useQuery({
    queryKey: ["assets", "page", gameId, params.toString()],
    queryFn: async ({ signal }) =>
      gameAssetPageSchema.parse(await apiFetch<unknown>(`/api/games/${gameId}/assets?${params}`, { signal })),
    enabled: isKnown,
    staleTime: STALE_TIME_MS,
    placeholderData: (previous, query) => (query?.queryKey[2] === gameId ? previous : undefined),
  });
  const query = isKnown ? paged : own;
  const rows: GameAsset[] = isKnown
    ? (paged.data?.items ?? [])
    : ownAssets.map((asset) => ({ name: asset.name, asset, item: null }));

  return {
    rows,
    ownAssets,
    referenceGameId,
    loading: query.isPending || (referenceGameId !== null && knownGames.isPending),
    failed: query.isError && !query.data,
    refetch: () => query.refetch(),
    paging: isKnown
      ? {
          search,
          page,
          pageSize,
          total: paged.data?.total ?? 0,
          changeSearch: (next: string) => {
            setSearch(next);
            setPage(1);
          },
          changePage: setPage,
          changePageSize: (next: number) => {
            setPageSize(next);
            setPage(1);
          },
        }
      : undefined,
  };
}
