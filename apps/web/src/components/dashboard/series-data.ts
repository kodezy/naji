import type { Bucket } from "@naji/schemas";

export type SeriesPoint = {
  start: string;
  purchases: number;
  sales: number;
  profit: number;
  cumulativeProfit: number;
};

export function toPoints(buckets: Bucket[]): SeriesPoint[] {
  return buckets.map((bucket) => ({
    start: bucket.start,
    purchases: Number(bucket.purchases),
    sales: Number(bucket.sales),
    profit: Number(bucket.profit),
    cumulativeProfit: Number(bucket.cumulativeProfit),
  }));
}
