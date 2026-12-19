import { MAX_SERVICE_AMOUNT, type ServiceStatus } from "@naji/schemas";

import { fieldError } from "../../../shared/http/app-error.js";
import { Decimal } from "../../../shared/money/decimal.js";
import { type ServicePrice, serviceTotal } from "../../../shared/money/service-total.js";

const MAX_AMOUNT = new Decimal(MAX_SERVICE_AMOUNT.toFixed(2));

type ServiceAmounts = { calculated: Decimal | null; recognized: Decimal | null };

export function serviceAmounts(input: ServicePrice & { status: ServiceStatus }): ServiceAmounts {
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
