import { DEFAULT_PAGE_SIZE, type ServiceStatus } from "@naji/schemas";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useCallback } from "react";

import { joinIds } from "@/shared/filters/ids";
import {
  type FilterKey,
  type FilterSearch,
  SECONDARY_FILTER_KEYS,
  type SecondaryFilterKey,
} from "@/shared/filters/search";

const CLEARED: Partial<FilterSearch> = {
  ...Object.fromEntries(SECONDARY_FILTER_KEYS.map((key) => [key, undefined])),
  from: undefined,
  to: undefined,
};

export function useFilters() {
  const search = useSearch({ strict: false }) as FilterSearch;
  const navigate = useNavigate();

  const update = useCallback(
    (changes: Partial<FilterSearch>, replace = false, preserveLocation = false) =>
      navigate({
        to: ".",
        search: (previous) => ({
          ...previous,
          ...changes,
          page: preserveLocation ? previous.page : undefined,
          expanded: preserveLocation ? previous.expanded : undefined,
        }),
        replace,
        resetScroll: false,
      }),
    [navigate],
  );

  const setFilters = useCallback(
    (changes: Partial<Record<FilterKey | SecondaryFilterKey, string[] | string | undefined>>, replace = false) => {
      const values = Object.fromEntries(
        Object.entries(changes).map(([key, value]) => [key, Array.isArray(value) ? joinIds(value) : value]),
      );

      return update(values, replace, replace);
    },
    [update],
  );

  function setStatus(status: ServiceStatus | "ALL" | undefined) {
    return update({ status });
  }

  function setPeriod(from: string | undefined, to: string | undefined) {
    return update({ from, to });
  }

  function setQuery(q: string) {
    const next = q.trim() || undefined;

    return update({ q: next }, search.q !== undefined);
  }

  function setPage(page: number) {
    return navigate({
      to: ".",
      search: (previous) => ({ ...previous, page: page > 1 ? page : undefined, expanded: undefined }),
      resetScroll: false,
    });
  }

  function setPageSize(pageSize: number) {
    return update({ pageSize: pageSize === DEFAULT_PAGE_SIZE ? undefined : pageSize });
  }

  function clear() {
    return update(CLEARED);
  }

  function reset() {
    return update({ ...CLEARED, q: undefined });
  }

  function clearGame() {
    return update({ gameId: undefined });
  }

  const activeKeys: SecondaryFilterKey[] = SECONDARY_FILTER_KEYS.filter((key) => search[key] !== undefined);
  const hasPeriod = search.from !== undefined || search.to !== undefined;
  const hasSecondaryFilters = activeKeys.length > 0 || hasPeriod || search.q !== undefined;

  function resetView() {
    return hasSecondaryFilters ? reset() : clearGame();
  }

  return {
    search,
    activeKeys,
    hasPeriod,
    hasSecondaryFilters,
    hasFilters: hasSecondaryFilters || search.gameId !== undefined,
    setFilters,
    setPage,
    setPageSize,
    setPeriod,
    setQuery,
    setStatus,
    clear,
    reset,
    resetView,
  };
}
