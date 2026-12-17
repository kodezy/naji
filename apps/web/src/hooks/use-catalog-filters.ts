import { MAX_FILTER_IDS } from "@naji/schemas";
import type { UseQueryResult } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  useAccounts,
  useAssets,
  useCategories,
  useCommunities,
  useCustomers,
  useGames,
  useServiceTypes,
  useServers,
} from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";
import { joinIds, parseIds } from "@/shared/filters/ids";
import { contextualOption } from "@/shared/filters/option-label";
import { type FilterSearch, GAME_BOUND_FILTER_KEYS, type SecondaryFilterKey } from "@/shared/filters/search";

type GameBoundKey = (typeof GAME_BOUND_FILTER_KEYS)[number];
type GameBoundSearch = Pick<FilterSearch, GameBoundKey>;
type ScopeChange = { href: string; ids: string[] };
type GameBoundOption = { id: string; gameId: string };
type Ownership = Record<GameBoundKey, Map<string, string> | undefined>;

export function useGameScope() {
  const { search } = useFilters();
  const gameCatalog = useGames();
  const gameIds = parseIds(search.gameId);
  const gameNames = new Map(gameCatalog.data?.map(({ id, name }) => [id, name]));
  const explicit = search.gameId !== undefined;
  const effectiveGames = [...gameNames.keys()].filter((id) => !explicit || gameIds.includes(id));
  const ready = gameCatalog.isSuccess && !gameCatalog.isPlaceholderData;

  function showGameContextFor(gameId: string | undefined): boolean {
    if (gameId === undefined) {
      return !ready || gameNames.size > 1;
    }

    const ids = parseIds(gameId);

    return (ready ? ids.filter((id) => gameNames.has(id)) : ids).length > 1;
  }

  return {
    gameCatalog,
    gameIds,
    gameNames,
    explicit,
    effectiveGameId: ready && effectiveGames.length === 1 ? effectiveGames[0] : undefined,
    showGameContext: showGameContextFor(search.gameId),
    showGameContextFor,
  };
}

export function useCatalogFilters({ reconcileUrl = false }: { reconcileUrl?: boolean } = {}) {
  const { t } = useTranslation("filters");
  const { search, activeKeys, setFilters } = useFilters();
  const href = useLocation({ select: (location) => location.href });
  const scope = useGameScope();
  const catalogs = {
    accountId: useAccounts(),
    serverId: useServers(),
    categoryId: useCategories(),
    assetId: useAssets(),
    serviceTypeId: useServiceTypes(),
  };
  const customers = useCustomers();
  const communities = useCommunities();
  const [deferred, setDeferred] = useState<ScopeChange>();
  const applied = useRef<ScopeChange>(undefined);
  const pending = deferred?.href === href ? deferred : undefined;
  const accounts = currentData(catalogs.accountId);
  const servers = currentData(catalogs.serverId);
  const categories = currentData(catalogs.categoryId);
  const assets = currentData(catalogs.assetId);
  const serviceTypes = currentData(catalogs.serviceTypeId);
  const ownership = useMemo(
    () => ({
      accountId: byGame(accounts),
      serverId: byGame(servers),
      categoryId: byGame(categories),
      assetId: byGame(assets),
      serviceTypeId: byGame(serviceTypes),
    }),
    [accounts, servers, categories, assets, serviceTypes],
  );
  const unresolved = GAME_BOUND_FILTER_KEYS.filter((key) => search[key] !== undefined && !ownership[key]);
  const waitingForOwnership = unresolved.length > 0;

  function reconcileGame(source: FilterSearch, gameId: string | undefined): FilterSearch {
    const ids = parseIds(gameId);

    return { ...source, ...compatibleFilters(source, ids, ownership), gameId: joinIds(ids) ?? gameId };
  }

  function changeGame(ids: string[]) {
    const next = [...new Set(ids)];
    if (next.length > MAX_FILTER_IDS && next.length >= scope.gameIds.length) {
      return;
    }

    const gamesLoaded = currentData(scope.gameCatalog) !== undefined;
    const removedGame = scope.gameIds.some((id) => !next.includes(id) && (!gamesLoaded || scope.gameNames.has(id)));
    const narrows = next.length > 0 && (!scope.explicit || removedGame);
    if (narrows && waitingForOwnership) {
      setDeferred({ href, ids: next });
      return;
    }

    setDeferred(undefined);
    return setFilters({ ...compatibleFilters(search, next, ownership), gameId: joinIds(next) });
  }

  useEffect(() => {
    if (!reconcileUrl) {
      return;
    }

    if (deferred && !pending) {
      setDeferred(undefined);
    }
    if (pending) {
      if (!waitingForOwnership && applied.current !== pending) {
        applied.current = pending;
        void setFilters({
          ...compatibleFilters(search, pending.ids, ownership),
          gameId: joinIds(pending.ids),
        }).finally(() => {
          setDeferred((current) => (current === pending ? undefined : current));
        });
      }

      return;
    }

    if (search.gameId !== undefined) {
      const ids = parseIds(search.gameId);
      const changes = compatibleFilters(search, ids, ownership);
      const gameId = joinIds(ids) ?? search.gameId;

      if (gameId !== search.gameId || Object.keys(changes).length > 0) {
        void setFilters({ ...changes, gameId }, true);
      }
    }
  }, [reconcileUrl, deferred, pending, waitingForOwnership, setFilters, search, ownership]);

  function options(key: SecondaryFilterKey) {
    if (key === "recordKind") {
      return [
        { id: "ASSET", name: t("kindAsset") },
        { id: "SERVICE", name: t("kindService") },
      ];
    }

    if (key === "customerId") {
      return (customers.data ?? []).map(({ id, name }) => ({ id, name }));
    }

    if (key === "communityId") {
      return (communities.data ?? []).map(({ id, name }) => ({ id, name }));
    }

    return (catalogs[key].data ?? [])
      .filter(({ gameId }) => !scope.explicit || scope.gameIds.includes(gameId))
      .map(({ id, name, gameId }) =>
        contextualOption({ id, name, game: scope.gameNames.get(gameId) }, scope.showGameContext),
      );
  }

  function retryGameChange() {
    return Promise.all(unresolved.map((key) => catalogs[key].refetch()));
  }

  return {
    search,
    activeKeys,
    scope,
    options,
    setFilters,
    reconcileGame,
    changeGame,
    pendingGameChange: pending !== undefined,
    failedGameChange: pending !== undefined && unresolved.some((key) => catalogs[key].isError),
    cancelGameChange: () => setDeferred(undefined),
    retryGameChange,
  };
}

function currentData<T>(query: UseQueryResult<T>): T | undefined {
  return query.isSuccess && !query.isPlaceholderData ? query.data : undefined;
}

function byGame(options: GameBoundOption[] | undefined): Map<string, string> | undefined {
  return options ? new Map(options.map(({ id, gameId }) => [id, gameId])) : undefined;
}

function compatibleFilters(source: FilterSearch, ids: string[], ownership: Ownership): GameBoundSearch {
  const changes: GameBoundSearch = {};

  if (ids.length === 0) {
    return changes;
  }

  for (const key of GAME_BOUND_FILTER_KEYS) {
    const games = ownership[key];
    if (!source[key] || !games) {
      continue;
    }

    const previous = parseIds(source[key]);
    const compatible = previous.filter((id) => {
      const gameId = games.get(id);

      return gameId === undefined || ids.includes(gameId);
    });

    if (compatible.length !== previous.length) {
      changes[key] = joinIds(compatible);
    }
  }

  return changes;
}
