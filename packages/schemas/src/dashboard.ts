import { z } from "zod";

import { filtersSchema, isoDateSchema, issueCopy } from "./common.js";

const DAY_MS = 86_400_000;
const MAX_SPAN_DAYS = 3660;
const amountSchema = z.string();
const limitSchema = z.coerce.number().int().min(1).max(20).default(5);
const periodIssue = {
  path: ["to"],
  ...issueCopy("to must not be before from and the period must be under ten years", "periodBounds"),
};

export const granularitySchema = z.enum(["day", "week", "month"]);
export const rankingMetricSchema = z.enum(["profit", "volume"]);

const periodSchema = filtersSchema.extend({ from: isoDateSchema, to: isoDateSchema });
const rankingQuerySchema = periodSchema
  .extend({ metric: rankingMetricSchema.default("profit"), limit: limitSchema })
  .refine(validPeriod, periodIssue);

export const dashboardQuerySchema = periodSchema.refine(validPeriod, periodIssue);
export const seriesQuerySchema = periodSchema
  .extend({ granularity: granularitySchema.optional() })
  .refine(validPeriod, periodIssue);
export const topCustomersQuerySchema = rankingQuerySchema;
export const topAssetsQuerySchema = rankingQuerySchema;

export const totalsSchema = z.object({
  totalPurchases: amountSchema,
  totalSales: amountSchema,
  realizedProfit: amountSchema,
  transactions: z.number().int(),
});

export const bucketSchema = z.object({
  start: isoDateSchema,
  purchases: amountSchema,
  sales: amountSchema,
  profit: amountSchema,
  cumulativeProfit: amountSchema,
  margin: amountSchema.nullable(),
  roi: amountSchema.nullable(),
});

export const seriesSchema = z.object({ granularity: granularitySchema, buckets: z.array(bucketSchema) });

export const topCustomerSchema = z.object({
  customerId: z.string(),
  name: z.string(),
  value: amountSchema,
  transactions: z.number().int(),
});

export const topAssetSchema = z.object({
  assetId: z.string(),
  name: z.string(),
  category: z.string(),
  value: amountSchema,
});

export const profitByGameSchema = z.object({
  gameId: z.string(),
  name: z.string(),
  profit: amountSchema,
});

export const profitByCategorySchema = z.object({
  name: z.string(),
  profit: amountSchema,
  categoryIds: z.array(z.string()).min(1),
});

export type Granularity = z.infer<typeof granularitySchema>;
export type RankingMetric = z.infer<typeof rankingMetricSchema>;
export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
export type SeriesQuery = z.infer<typeof seriesQuerySchema>;
export type TopCustomersQuery = z.infer<typeof topCustomersQuerySchema>;
export type TopAssetsQuery = z.infer<typeof topAssetsQuerySchema>;
export type Totals = z.infer<typeof totalsSchema>;
export type Bucket = z.infer<typeof bucketSchema>;
export type Series = z.infer<typeof seriesSchema>;
export type TopCustomer = z.infer<typeof topCustomerSchema>;
export type TopAsset = z.infer<typeof topAssetSchema>;
export type ProfitByGame = z.infer<typeof profitByGameSchema>;
export type ProfitByCategory = z.infer<typeof profitByCategorySchema>;

function validPeriod({ from, to }: { from: string; to: string }): boolean {
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS;

  return days >= 0 && days < MAX_SPAN_DAYS;
}
