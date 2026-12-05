import { z } from "zod";

import { filtersSchema, isoDateSchema } from "./common.js";

const DAY_MS = 86_400_000;
const MAX_SPAN_DAYS = 3660;
const amountSchema = z.string();

export const granularitySchema = z.enum(["day", "week", "month"]);
export const customerMetricSchema = z.enum(["profit", "volume"]);

const periodSchema = filtersSchema.extend({ from: isoDateSchema, to: isoDateSchema });

function validPeriod({ from, to }: { from: string; to: string }): boolean {
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS;

  return days >= 0 && days < MAX_SPAN_DAYS;
}

const periodIssue = { path: ["to"], message: "to must not be before from and the period must be under ten years" };
const limitSchema = z.coerce.number().int().min(1).max(20).default(5);

export const dashboardQuerySchema = periodSchema.refine(validPeriod, periodIssue);
export const seriesQuerySchema = periodSchema
  .extend({ granularity: granularitySchema.optional() })
  .refine(validPeriod, periodIssue);
export const topCustomersQuerySchema = periodSchema
  .extend({ metric: customerMetricSchema.default("profit"), limit: limitSchema })
  .refine(validPeriod, periodIssue);
export const topAssetsQuerySchema = periodSchema.extend({ limit: limitSchema }).refine(validPeriod, periodIssue);
export const inventoryQuerySchema = filtersSchema;

export const totalsSchema = z.object({
  totalPurchases: amountSchema,
  totalSales: amountSchema,
  realizedProfit: amountSchema,
  transactions: z.number().int(),
});

export const summarySchema = z.object({ current: totalsSchema, previous: totalsSchema });

export const bucketSchema = z.object({
  start: isoDateSchema,
  purchases: amountSchema,
  sales: amountSchema,
  profit: amountSchema,
  cumulativeProfit: amountSchema,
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
  profit: amountSchema,
  quantitySold: z.number().int(),
});

export const inventoryItemSchema = z.object({
  assetId: z.string(),
  name: z.string(),
  category: z.string(),
  quantity: z.number().int(),
  cost: amountSchema,
  averageCost: amountSchema.nullable(),
});

export type Granularity = z.infer<typeof granularitySchema>;
export type CustomerMetric = z.infer<typeof customerMetricSchema>;
export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
export type SeriesQuery = z.infer<typeof seriesQuerySchema>;
export type TopCustomersQuery = z.infer<typeof topCustomersQuerySchema>;
export type TopAssetsQuery = z.infer<typeof topAssetsQuerySchema>;
export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;
export type Totals = z.infer<typeof totalsSchema>;
export type Summary = z.infer<typeof summarySchema>;
export type Bucket = z.infer<typeof bucketSchema>;
export type Series = z.infer<typeof seriesSchema>;
export type TopCustomer = z.infer<typeof topCustomerSchema>;
export type TopAsset = z.infer<typeof topAssetSchema>;
export type InventoryItem = z.infer<typeof inventoryItemSchema>;
