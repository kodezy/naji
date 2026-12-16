import { z } from "zod";

import { amountSchema, filtersSchema, isoDateSchema, isoDateTimeSchema } from "./common.js";

const DAY_MS = 86_400_000;
const MAX_SPAN_DAYS = 3660;
const limitSchema = z.coerce.number().int().min(1).max(20).default(5);
const periodIssue = { path: ["to"], message: "to must not be before from and the period must be under ten years" };

export const granularitySchema = z.enum(["hour", "day", "week", "month"]);
const rankingMetricSchema = z.enum(["profit", "volume"]);

const periodSchema = filtersSchema.extend({ from: isoDateSchema, to: isoDateSchema });
const rankingQuerySchema = periodSchema
  .extend({ metric: rankingMetricSchema.default("profit"), limit: limitSchema })
  .refine(validPeriod, periodIssue);

export const performanceQuerySchema = periodSchema.refine(validPeriod, periodIssue);
export const seriesQuerySchema = periodSchema
  .extend({ granularity: granularitySchema.optional() })
  .refine(validPeriod, periodIssue);
export const topCustomersQuerySchema = rankingQuerySchema;
export const topAssetsQuerySchema = rankingQuerySchema;
export const topGamesQuerySchema = rankingQuerySchema;
export const topCategoriesQuerySchema = rankingQuerySchema;

export const totalsSchema = z.object({
  totalPurchases: amountSchema,
  totalSales: amountSchema,
  realizedProfit: amountSchema,
  transactions: z.number().int(),
});

const bucketSchema = z.object({
  purchases: amountSchema,
  sales: amountSchema,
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
  transactions: z.number().int(),
});

export const topAssetSchema = z.object({
  assetId: z.string(),
  gameId: z.string(),
  game: z.string(),
  name: z.string(),
  category: z.string(),
  value: amountSchema,
});

export const topGameSchema = z.object({
  gameId: z.string(),
  name: z.string(),
  value: amountSchema,
});

export const topCategorySchema = z.object({
  name: z.string(),
  value: amountSchema,
  categoryIds: z.array(z.string()).min(1),
});

export type Granularity = z.infer<typeof granularitySchema>;
export type RankingMetric = z.infer<typeof rankingMetricSchema>;
export type PerformanceQuery = z.infer<typeof performanceQuerySchema>;
export type SeriesQuery = z.infer<typeof seriesQuerySchema>;
export type TopCustomersQuery = z.infer<typeof topCustomersQuerySchema>;
export type TopAssetsQuery = z.infer<typeof topAssetsQuerySchema>;
export type TopGamesQuery = z.infer<typeof topGamesQuerySchema>;
export type TopCategoriesQuery = z.infer<typeof topCategoriesQuerySchema>;
export type Totals = z.infer<typeof totalsSchema>;
export type Series = z.infer<typeof seriesSchema>;
export type Bucket = Series["buckets"][number];
export type TopCustomer = z.infer<typeof topCustomerSchema>;
export type TopAsset = z.infer<typeof topAssetSchema>;
export type TopGame = z.infer<typeof topGameSchema>;
export type TopCategory = z.infer<typeof topCategorySchema>;

function validPeriod({ from, to }: { from: string; to: string }): boolean {
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS;

  return days >= 0 && days < MAX_SPAN_DAYS;
}
