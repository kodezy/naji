import {
  type CreateServiceTransactionInput,
  type Locale,
  MAX_AMOUNT,
  MAX_BILLABLE_MINUTES,
  type ServiceTransactionDto,
  type UpdateServiceTransactionInput,
} from "@naji/schemas";
import { z } from "zod";

import {
  customerFields,
  formShape,
  sharedEditValues,
  sharedFields,
  type TransactionFormValues,
} from "@/features/transactions/form/values/shared";
import { hourlyTotal } from "@/features/transactions/utils/service-total";
import { formatHours, parseHours } from "@/shared/format/hours";
import { formatMoney, parseMoneyInput } from "@/shared/format/money";

export function buildServiceSchema(locale: Locale) {
  return z
    .object({
      ...formShape(),
      newServiceName: z.string().trim(),
      startedAt: z.string().refine((value) => value.length >= 1, {
        message: "Choose when the work started",
        params: { i18n: "chooseStart" },
      }),
    })
    .superRefine((values, context) => {
      const issue = (path: string, i18n: string) =>
        context.addIssue({ code: "custom", path: [path], message: i18n, params: { i18n } });
      const price = parseMoneyInput(values.price, locale);
      const completed = values.status === "COMPLETED";
      const hourly = values.pricing === "HOURLY";

      if (!values.serviceId && !values.newServiceName) {
        issue("serviceId", "chooseService");
      }

      if (values.newServiceName && !values.newServiceCategoryId) {
        issue("newServiceCategoryId", "chooseCategory");
      }

      if (price === null || Number(price) <= 0) {
        issue("price", "enterAmountAboveZero");
      } else if (Number(price) > MAX_AMOUNT) {
        issue("price", "amountTooLarge");
      }

      const problem = hourly ? hoursProblem(parseHours(values.hours), price, completed) : undefined;

      if (problem) {
        issue(...problem);
      }

      if (completed && !values.completedAt) {
        issue("completedAt", "chooseCompletion");
      } else if (completed && values.startedAt && values.completedAt < values.startedAt) {
        issue("completedAt", "completionBeforeStart");
      }
    });
}

export function serviceDefaults(startedAt: string) {
  return {
    serviceId: "",
    newServiceName: "",
    newServiceCategoryId: "",
    startedAt,
    status: "IN_PROGRESS" as const,
    pricing: "FIXED" as const,
    price: "",
    hours: "",
    completedAt: "",
  };
}

export function serviceEditValues(transaction: ServiceTransactionDto, locale: Locale) {
  const minutes = transaction.billableMinutes;

  return {
    ...sharedEditValues(transaction),
    serviceId: transaction.serviceId,
    status: transaction.status,
    pricing: transaction.pricing,
    price: formatMoney(transaction.price, locale),
    hours: minutes === null ? "" : formatHours(minutes, locale),
    completedAt: transaction.completedAt ?? "",
  };
}

export function toServiceCreateInput(values: TransactionFormValues, locale: Locale): CreateServiceTransactionInput {
  return { ...serviceFields(values, locale), ...serviceChoice(values), ...customerFields(values) };
}

export function toServiceUpdateInput(values: TransactionFormValues, locale: Locale): UpdateServiceTransactionInput {
  return { ...serviceFields(values, locale), serviceId: values.serviceId, customerId: values.customerId || undefined };
}

function serviceFields(values: TransactionFormValues, locale: Locale) {
  return {
    ...sharedFields(values),
    recordKind: "SERVICE" as const,
    status: values.status,
    pricing: values.pricing,
    price: parseMoneyInput(values.price, locale) ?? "0",
    billableMinutes: values.pricing === "HOURLY" ? parseHours(values.hours) : undefined,
    startedAt: values.startedAt,
    completedAt: values.status === "COMPLETED" ? values.completedAt : undefined,
  };
}

function serviceChoice({ serviceId, newServiceName, newServiceCategoryId }: TransactionFormValues) {
  return serviceId ? { serviceId } : { newService: { name: newServiceName, serviceCategoryId: newServiceCategoryId } };
}

function hoursProblem(
  minutes: number | undefined,
  price: string | null,
  completed: boolean,
): readonly [field: "hours" | "price", key: string] | undefined {
  if (minutes === undefined) {
    return completed ? ["hours", "enterDuration"] : undefined;
  }

  if (minutes < 1) {
    return ["hours", "enterDuration"];
  }

  if (Number.isNaN(minutes)) {
    return ["hours", "durationInvalid"];
  }

  if (minutes > MAX_BILLABLE_MINUTES) {
    return ["hours", "durationTooLong"];
  }

  const total = price ? hourlyTotal(price, minutes) : undefined;

  if (total !== undefined && Number(total) > MAX_AMOUNT) {
    return ["price", "amountTooLarge"];
  }

  if (completed && total === "0.00") {
    return ["price", "totalRoundsToZero"];
  }

  return undefined;
}
