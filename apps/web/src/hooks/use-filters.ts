import { DEFAULT_PAGE_SIZE } from "@naji/schemas";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { joinIds } from "@/shared/filters/ids";
import { FILTER_KEYS, type FilterKey, type FilterSearch } from "@/shared/filters/search";

const CLEARED: Partial<FilterSearch> = {
  ...Object.fromEntries(FILTER_KEYS.map((key) => [key, undefined])),
  from: undefined,
  to: undefined,
};

export function useFilters() {
  const search = useSearch({ strict: false }) as FilterSearch;
  const navigate = useNavigate();

  function update(changes: Partial<FilterSearch>, replace = false) {
    return navigate({
      to: ".",
      search: (previous) => ({ ...previous, ...changes, page: undefined }),
      replace,
      resetScroll: false,
    });
  }

  function setFilters(changes: Partial<Record<FilterKey, string[]>>) {
    return update(Object.fromEntries(Object.entries(changes).map(([key, ids]) => [key, joinIds(ids)])));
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
      search: (previous) => ({ ...previous, page: page > 1 ? page : undefined }),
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

  const activeKeys = FILTER_KEYS.filter((key) => search[key] !== undefined);

  return {
    search,
    activeKeys,
    hasPeriod: search.from !== undefined || search.to !== undefined,
    hasFilters: activeKeys.length > 0 || search.from !== undefined || search.to !== undefined || search.q !== undefined,
    setFilters,
    setPage,
    setPageSize,
    setPeriod,
    setQuery,
    clear,
    reset,
  };
}
