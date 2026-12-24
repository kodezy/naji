import { MAX_AMOUNT, type ServiceStatus } from "@naji/schemas";

import { fieldError } from "../../../shared/http/app-error.js";
import type { Decimal } from "../../../shared/money/decimal.js";
import { type ServicePrice, serviceTotal } from "../../../shared/money/service-total.js";

export function recognizedTotal(input: ServicePrice & { status: ServiceStatus }): Decimal | null {
  const calculated = serviceTotal(input);

  if (calculated?.greaterThan(MAX_AMOUNT)) {
    throw fieldError(input.pricing === "HOURLY" ? "billableMinutes" : "price", "The total is out of range");
  }

  if (input.status !== "COMPLETED") {
    return null;
  }

  if (!calculated || calculated.lessThanOrEqualTo(0)) {
    throw fieldError("billableMinutes", "The total must be greater than zero");
  }

  return calculated;
}
