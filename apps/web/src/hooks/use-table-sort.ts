import type { SortOrder } from "@naji/schemas";
import { useNavigate, useSearch } from "@tanstack/react-router";

export type SortState<Key extends string> = { key: Key; order: SortOrder };

type SearchSort = { sort?: string; order?: SortOrder };

export function useTableSort<Key extends string>(
  natural: Record<Key, SortOrder>,
  fallback?: SortState<Key>,
  clearExpandedOnSort = false,
) {
  const search = useSearch({ strict: false }) as SearchSort;
  const navigate = useNavigate();
  const requested = isKey(natural, search.sort)
    ? { key: search.sort, order: search.order ?? natural[search.sort] }
    : undefined;
  const sort = requested ?? fallback;

  function apply(next: SortState<Key> | undefined) {
    const isFallback = next?.key === fallback?.key && next?.order === fallback?.order;
    const stored = next && !isFallback ? next : undefined;

    return navigate({
      to: ".",
      search: (previous) => ({
        ...previous,
        sort: stored?.key,
        order: stored?.order,
        page: undefined,
        ...(clearExpandedOnSort ? { expanded: undefined } : {}),
      }),
      resetScroll: false,
    });
  }

  function toggle(key: Key) {
    if (sort?.key !== key) {
      return apply({ key, order: natural[key] });
    }

    if (sort.order === natural[key]) {
      return apply({ key, order: sort.order === "asc" ? "desc" : "asc" });
    }

    return apply(fallback);
  }

  return { sort, toggle };
}

function isKey<Key extends string>(natural: Record<Key, SortOrder>, value: string | undefined): value is Key {
  return value !== undefined && Object.hasOwn(natural, value);
}
