import type { ServicePricing } from "@naji/schemas";

import { Decimal } from "./decimal.js";

const MINUTES_PER_HOUR = 60;

export type ServicePrice = {
  pricing: ServicePricing;
  price: string;
  billableMinutes?: number | null;
};

export function serviceTotal({ pricing, price, billableMinutes }: ServicePrice): Decimal | null {
  if (pricing === "FIXED") {
    return new Decimal(price);
  }

  if (billableMinutes === undefined || billableMinutes === null) {
    return null;
  }

  return new Decimal(price)
    .times(billableMinutes)
    .dividedBy(MINUTES_PER_HOUR)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
}
