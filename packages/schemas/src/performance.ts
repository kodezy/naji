import { z } from "zod";

import {
  amountSchema,
  filterIdsSchema,
  filtersSchema,
  isoDateSchema,
  isoDateTimeSchema,
  searchSchema,
} from "./common.js";

const DAY_MS = 86_400_000;
const MAX_SPAN_DAYS = 3660;
const limitSchema = z.coerce.number().int().min(1).max(20).default(5);
const periodIssue = { path: ["to"], message: "to must not be before from and the period must be under ten years" };

export const granularitySchema = z.enum(["hour", "day", "week", "month"]);
export const rankingMetricSchema = z.enum(["profit", "sales"]);
export const assetRankingMetricSchema = z.enum([...rankingMetricSchema.options, "roi"]);

export const performanceFiltersSchema = filtersSchema.extend({ serviceCategoryId: filterIdsSchema });

const periodSchema = performanceFiltersSchema.extend({ from: isoDateSchema, to: isoDateSchema });
export const rankingQuerySchema = periodSchema
  .extend({ metric: rankingMetricSchema.default("profit"), limit: limitSchema })
  .refine(validPeriod, periodIssue);

export const assetRankingQuerySchema = periodSchema
  .extend({ metric: assetRankingMetricSchema.default("profit"), limit: limitSchema })
  .refine(validPeriod, periodIssue);

export const serviceRankingQuerySchema = periodSchema.extend({ limit: limitSchema }).refine(validPeriod, periodIssue);

export const performanceQuerySchema = periodSchema.refine(validPeriod, periodIssue);
export const seriesQuerySchema = periodSchema
  .extend({ granularity: granularitySchema.optional() })
  .refine(validPeriod, periodIssue);

export const totalsSchema = z.object({
  totalPurchases: amountSchema,
  totalSales: amountSchema,
  realizedProfit: amountSchema,
  balance: amountSchema,
});

const bucketSchema = z.object({
  purchases: amountSchema,
  sales: amountSchema,
  serviceSales: amountSchema,
  profit: amountSchema,
  cumulativeProfit: amountSchema,
  margin: amountSchema.nullable(),
  roi: amountSchema.nullable(),
});

export const seriesSchema = z.discriminatedUnion("granularity", [
  z.object({
    granularity: z.literal("hour"),
    buckets: z.array(bucketSchema.extend({ start: isoDateTimeSchema.endsWith(":00") })),
  }),
  z.object({
    granularity: granularitySchema.exclude(["hour"]),
    buckets: z.array(bucketSchema.extend({ start: isoDateSchema })),
  }),
]);

export const topCustomerSchema = z.object({
  customerId: z.string(),
  name: z.string(),
  value: amountSchema,
});

export const topCommunitySchema = z.object({
  communityId: z.string(),
  name: z.string(),
  value: amountSchema,
});

export const topAssetSchema = z.object({
  assetId: z.string(),
  gameId: z.string(),
  game: z.string(),
  name: z.string(),
  category: z.string(),
  value: amountSchema,
  profit: amountSchema,
});

export const topGameSchema = z.object({
  gameId: z.string(),
  name: z.string(),
  value: amountSchema,
});

export const topCategorySchema = z.object({
  name: z.string(),
  value: amountSchema,
  profit: amountSchema,
  categoryIds: z.array(z.string()).min(1),
});

export const topServiceSchema = z.object({
  serviceId: z.string(),
  serviceCategoryId: z.string(),
  gameId: z.string(),
  game: z.string(),
  name: z.string(),
  category: z.string(),
  value: amountSchema,
  transactions: z.number().int(),
});

export const topServiceCategorySchema = z.object({
  name: z.string(),
  value: amountSchema,
  serviceCategoryIds: z.array(z.string()).min(1),
});

export const servicesOverviewQuerySchema = performanceFiltersSchema.extend({
  q: searchSchema,
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
});

export const servicesOverviewSchema = z.object({
  inProgress: z.number().int(),
  completed: z.number().int(),
  canceled: z.number().int(),
});

export type Granularity = z.infer<typeof granularitySchema>;
export type RankingMetric = z.infer<typeof rankingMetricSchema>;
export type AssetRankingMetric = z.infer<typeof assetRankingMetricSchema>;
export type PerformanceQuery = z.infer<typeof performanceQuerySchema>;
export type RankingQuery = z.infer<typeof rankingQuerySchema>;
export type AssetRankingQuery = z.infer<typeof assetRankingQuerySchema>;
export type SeriesQuery = z.infer<typeof seriesQuerySchema>;
export type ServiceRankingQuery = z.infer<typeof serviceRankingQuerySchema>;
export type PerformanceFilters = z.infer<typeof performanceFiltersSchema>;
export type Totals = z.infer<typeof totalsSchema>;
export type Series = z.infer<typeof seriesSchema>;
export type Bucket = Series["buckets"][number];
export type TopCustomer = z.infer<typeof topCustomerSchema>;
export type TopCommunity = z.infer<typeof topCommunitySchema>;
export type TopAsset = z.infer<typeof topAssetSchema>;
export type TopGame = z.infer<typeof topGameSchema>;
export type TopCategory = z.infer<typeof topCategorySchema>;
export type TopService = z.infer<typeof topServiceSchema>;
export type TopServiceCategory = z.infer<typeof topServiceCategorySchema>;
export type ServicesOverviewQuery = z.infer<typeof servicesOverviewQuerySchema>;
export type ServicesOverview = z.infer<typeof servicesOverviewSchema>;

function validPeriod({ from, to }: { from: string; to: string }): boolean {
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS;

  return days >= 0 && days < MAX_SPAN_DAYS;
}
