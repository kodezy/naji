import {
  filtersSchema,
  granularitySchema,
  isoDateSchema,
  MAX_PAGE_SIZE,
  performanceFiltersSchema,
  recordKindSchema,
  serviceStatusSchema,
  sortOrderSchema,
} from "@naji/schemas";
import { defaultParseSearch, defaultStringifySearch } from "@tanstack/react-router";
import { z } from "zod";

export const PAGE_SIZES = [10, 25, 50, 100] as const;

export const FILTER_KEYS = filtersSchema.keyof().options;

export type FilterKey = (typeof FILTER_KEYS)[number];

export const PERFORMANCE_FILTER_KEYS = performanceFiltersSchema.keyof().options;

export const BASE_FILTER_KEYS = FILTER_KEYS.filter((key) => key !== "gameId");

const RECORD_FILTER_KEYS = ["recordKind", "serviceCategoryId"] as const;

export const SECONDARY_FILTER_KEYS = [...BASE_FILTER_KEYS, ...RECORD_FILTER_KEYS] as const;

export type SecondaryFilterKey = (typeof SECONDARY_FILTER_KEYS)[number];

export const GAME_BOUND_FILTER_KEYS = ["accountId", "serverId", "categoryId", "assetId", "serviceCategoryId"] as const;

const GAME_SCOPED_PATHS = ["/performance", "/transactions", "/services", "/inventory"] as const;

const text = z.string().min(1).optional().catch(undefined);
const day = isoDateSchema.optional().catch(undefined);
const page = z.coerce.number().int().min(1).optional().catch(undefined);
const pageSize = z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).optional().catch(undefined);

export const filterSearchSchema = z.object({
  gameId: text,
  accountId: text,
  serverId: text,
  categoryId: text,
  assetId: text,
  customerId: text,
  communityId: text,
  recordKind: recordKindSchema.optional().catch(undefined),
  serviceCategoryId: text,
  status: z
    .enum([...serviceStatusSchema.options, "ALL"])
    .optional()
    .catch(undefined),
  from: day,
  to: day,
  q: text,
  page,
  pageSize,
  sort: text,
  expanded: text,
  order: sortOrderSchema.optional().catch(undefined),
});

export type FilterSearch = z.infer<typeof filterSearchSchema>;

export const performanceSearchSchema = filterSearchSchema.extend({
  granularity: granularitySchema.optional().catch(undefined),
});

export type PerformanceSearch = z.infer<typeof performanceSearchSchema>;

export const gameScopeSearchCodec = {
  parseSearch(value: string): Record<string, unknown> {
    const search: Record<string, unknown> = defaultParseSearch(value);
    const games = new URLSearchParams(value).getAll("gameId");

    if (games.length > 0) {
      search.gameId = games.join(",");
    }

    return search;
  },

  stringifySearch(search: Record<string, unknown>): string {
    const value = defaultStringifySearch(search);

    if (typeof search.gameId !== "string") {
      return value;
    }

    const params = new URLSearchParams(value);

    params.set("gameId", search.gameId);

    return `?${params}`;
  },
};

export function isGameScopedPath(path: string): boolean {
  const pathname = path.replace(/\/$/, "");

  return GAME_SCOPED_PATHS.some((route) => route === pathname);
}
