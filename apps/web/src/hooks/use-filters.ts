import { useNavigate, useSearch } from "@tanstack/react-router";

import { DEFAULT_PAGE_SIZE, FILTER_KEYS, type FilterKey, type FilterSearch } from "@/shared/filters/search";

const GAME_BOUND_KEYS: FilterKey[] = ["accountId", "worldId", "assetId"];

export function useFilters() {
  const search = useSearch({ strict: false }) as FilterSearch;
  const navigate = useNavigate();

  function update(changes: Partial<FilterSearch>) {
    return navigate({ to: ".", search: (previous) => ({ ...previous, ...changes, page: undefined }) });
  }

  function setFilter(key: FilterKey, value: string | undefined) {
    const dependents = key === "gameId" ? Object.fromEntries(GAME_BOUND_KEYS.map((bound) => [bound, undefined])) : {};

    return update({ ...dependents, [key]: value });
  }

  function setPeriod(from: string | undefined, to: string | undefined) {
    return update({ from, to });
  }

  function setQuery(q: string) {
    return update({ q: q.trim() || undefined });
  }

  function setPage(page: number) {
    return navigate({ to: ".", search: (previous) => ({ ...previous, page: page > 1 ? page : undefined }) });
  }

  function setPageSize(pageSize: number) {
    return update({ pageSize: pageSize === DEFAULT_PAGE_SIZE ? undefined : pageSize });
  }

  function clear() {
    return update({
      ...Object.fromEntries(FILTER_KEYS.map((key) => [key, undefined])),
      from: undefined,
      to: undefined,
    });
  }

  function reset() {
    return update({
      ...Object.fromEntries(FILTER_KEYS.map((key) => [key, undefined])),
      from: undefined,
      to: undefined,
      q: undefined,
    });
  }

  const activeKeys = FILTER_KEYS.filter((key) => search[key] !== undefined);

  return {
    search,
    activeKeys,
    activeCount: activeKeys.length,
    hasPeriod: search.from !== undefined || search.to !== undefined,
    hasFilters: activeKeys.length > 0 || search.from !== undefined || search.to !== undefined || search.q !== undefined,
    setFilter,
    setPage,
    setPageSize,
    setPeriod,
    setQuery,
    clear,
    reset,
  };
}
