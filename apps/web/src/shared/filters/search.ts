import { filtersSchema, granularitySchema, isoDateSchema, sortOrderSchema } from "@naji/schemas";
import { z } from "zod";

const text = z.string().min(1).optional().catch(undefined);
const day = isoDateSchema.optional().catch(undefined);
const positive = z.coerce.number().int().min(1).optional().catch(undefined);

export const PAGE_SIZES = [10, 25, 50, 100] as const;

export const FILTER_KEYS = filtersSchema.keyof().options;

export type FilterKey = (typeof FILTER_KEYS)[number];

export const filterSearchSchema = z.object({
  gameId: text,
  accountId: text,
  serverId: text,
  categoryId: text,
  assetId: text,
  customerId: text,
  from: day,
  to: day,
  q: text,
  page: positive,
  pageSize: positive,
  sort: text,
  expanded: text,
  order: sortOrderSchema.optional().catch(undefined),
});

export type FilterSearch = z.infer<typeof filterSearchSchema>;

export const dashboardSearchSchema = filterSearchSchema.extend({
  granularity: granularitySchema.optional().catch(undefined),
});

export type DashboardSearch = z.infer<typeof dashboardSearchSchema>;
