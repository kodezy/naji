import { MAX_SERVICE_AMOUNT, type ServicePricing, type ServiceStatus } from "@naji/schemas";

import { fieldError } from "../../../shared/http/app-error.js";
import { Decimal } from "../../../shared/money/decimal.js";

const MINUTES_PER_HOUR = 60;
const MAX_AMOUNT = new Decimal(MAX_SERVICE_AMOUNT.toFixed(2));

type Pricing = {
  pricing: ServicePricing;
  price: string;
  billableMinutes?: number | null;
};

export type ServiceAmounts = { calculated: Decimal | null; recognized: Decimal | null };

export function serviceTotal({ pricing, price, billableMinutes }: Pricing): Decimal | null {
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

export function serviceAmounts(input: Pricing & { status: ServiceStatus }): ServiceAmounts {
  const calculated = serviceTotal(input);

  if (calculated?.greaterThan(MAX_AMOUNT)) {
    throw fieldError(input.pricing === "HOURLY" ? "billableMinutes" : "price", "The total is out of range");
  }

  if (input.status !== "COMPLETED") {
    return { calculated, recognized: null };
  }

  if (!calculated || calculated.lessThanOrEqualTo(0)) {
    throw fieldError("billableMinutes", "The total must be greater than zero");
  }

  return { calculated, recognized: calculated };
}
