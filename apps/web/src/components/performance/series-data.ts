import type { Bucket } from "@naji/schemas";

import { toIsoDate } from "@/shared/format/date";

const PLOT_HEIGHT_PX = 220;
const LABEL_HEIGHT_PX = 18;

export type SeriesPoint = {
  start: string;
  purchases: number;
  sales: number;
  profit: number;
  cumulativeProfit: number;
  margin: number | null;
  roi: number | null;
};

export function toPoints(buckets: Bucket[], today = toIsoDate(new Date())): SeriesPoint[] {
  return buckets
    .filter((bucket) => bucket.start.slice(0, 10) <= today)
    .map((bucket) => ({
      start: bucket.start,
      purchases: Number(bucket.purchases),
      sales: Number(bucket.sales),
      profit: Number(bucket.profit),
      cumulativeProfit: Number(bucket.cumulativeProfit),
      margin: bucket.margin === null ? null : Number(bucket.margin),
      roi: bucket.roi === null ? null : Number(bucket.roi),
    }));
}

export function endLabelsFit(points: SeriesPoint[]): boolean {
  const last = points.at(-1);
  const max = points.reduce((highest, point) => Math.max(highest, point.purchases, point.sales), 0);

  if (!last || max === 0) {
    return true;
  }

  return (Math.abs(last.purchases - last.sales) / max) * PLOT_HEIGHT_PX >= LABEL_HEIGHT_PX;
}
