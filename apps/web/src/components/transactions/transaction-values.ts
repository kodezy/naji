import {
  type AssetTransactionDto,
  type CreateAssetTransactionInput,
  type CreateServiceTransactionInput,
  DESCRIPTION_MAX_LENGTH,
  MAX_AMOUNT,
  MAX_BILLABLE_MINUTES,
  type RecordKind,
  type ServicePricing,
  type ServiceStatus,
  type ServiceTransactionDto,
  servicePricingSchema,
  serviceStatusSchema,
  type TransactionDto,
  type TransactionType,
  transactionTypeSchema,
  type UpdateAssetTransactionInput,
  type UpdateServiceTransactionInput,
} from "@naji/schemas";
import { z } from "zod";

import { hourlyTotal } from "@/components/transactions/service-total";
import { formatHours, parseHours } from "@/shared/format/hours";
import { formatMoney, parseMoneyInput } from "@/shared/format/money";
import type { Locale } from "@/shared/i18n/locale";
import { type ReferencePick, toReferenceInput } from "@/shared/reference/reference-pick";

const GROUPED_QUANTITY_BR = /^\d{1,3}(\.\d{3})+$/;
const GROUPED_QUANTITY_US = /^\d{1,3}(,\d{3})+$/;
const PLAIN_QUANTITY = /^\d+$/;

const referencePickSchema = z.custom<ReferencePick | null>();

export type TransactionFormValues = {
  type: TransactionType;
  gameId: string;
  accountId: string;
  serverId: string;
  newServerReference: ReferencePick | null;
  assetId: string;
  newAssetName: string;
  newAssetReference: ReferencePick | null;
  newAssetCategoryId: string;
  customerId: string;
  newCustomerName: string;
  quantity: string;
  total: string;
  occurredOn: string;
  description: string;
  serviceId: string;
  newServiceName: string;
  newServiceReference: ReferencePick | null;
  newServiceTypeId: string;
  startedAt: string;
  status: ServiceStatus;
  pricing: ServicePricing;
  price: string;
  hours: string;
  completedAt: string;
};

type Shared = Omit<UpdateAssetTransactionInput, "assetId" | "customerId">;

export function parseQuantityInput(text: string, locale: Locale): number | null {
  const cleaned = text.trim();
  const grouped = locale === "pt-BR" ? GROUPED_QUANTITY_BR : GROUPED_QUANTITY_US;

  if (!grouped.test(cleaned) && !PLAIN_QUANTITY.test(cleaned)) {
    return null;
  }

  const value = Number(cleaned.replaceAll(locale === "pt-BR" ? "." : ",", ""));

  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function buildFormSchema(locale: Locale, kind: RecordKind = "ASSET") {
  return kind === "SERVICE" ? buildServiceSchema(locale) : buildAssetSchema(locale);
}

export function createDefaults(gameId: string, today: string): TransactionFormValues {
  return {
    type: "BUY",
    gameId,
    accountId: "",
    serverId: "",
    newServerReference: null,
    assetId: "",
    newAssetName: "",
    newAssetReference: null,
    newAssetCategoryId: "",
    customerId: "",
    newCustomerName: "",
    quantity: "1",
    total: "",
    occurredOn: today,
    description: "",
    ...serviceDefaults(today),
  };
}

export function editDefaults(transaction: TransactionDto, locale: Locale): TransactionFormValues {
  return transaction.recordKind === "SERVICE"
    ? serviceEditDefaults(transaction, locale)
    : assetEditDefaults(transaction, locale);
}

export function withSavedRecords(values: TransactionFormValues, saved: TransactionDto): TransactionFormValues {
  return {
    ...values,
    ...(saved.recordKind === "SERVICE" ? { serviceId: saved.serviceId } : { assetId: saved.assetId }),
    serverId: saved.serverId ?? "",
    newServerReference: null,
    newAssetName: "",
    newAssetReference: null,
    newAssetCategoryId: "",
    newServiceName: "",
    newServiceReference: null,
    newServiceTypeId: "",
    customerId: saved.customerId ?? "",
    newCustomerName: "",
  };
}

export function toCreateInput(values: TransactionFormValues, locale: Locale): CreateAssetTransactionInput {
  return {
    ...sharedFields(values, locale),
    ...assetFields(values),
    ...serverFields(values),
    ...customerFields(values),
  };
}

export function toUpdateInput(values: TransactionFormValues, locale: Locale): UpdateAssetTransactionInput {
  return {
    ...sharedFields(values, locale),
    assetId: values.assetId,
    customerId: values.customerId || undefined,
  };
}

export function toServiceCreateInput(values: TransactionFormValues, locale: Locale): CreateServiceTransactionInput {
  return {
    ...serviceFields(values, locale),
    ...serviceChoice(values),
    ...serverFields(values),
    ...customerFields(values),
  };
}

export function toServiceUpdateInput(values: TransactionFormValues, locale: Locale): UpdateServiceTransactionInput {
  return { ...serviceFields(values, locale), serviceId: values.serviceId, customerId: values.customerId || undefined };
}

function sharedShape() {
  return {
    gameId: z.string().refine((value) => value.length >= 1, {
      message: "Choose a game",
      params: { i18n: "chooseGame" },
    }),
    accountId: z.string(),
    serverId: z.string(),
    newServerReference: referencePickSchema,
    customerId: z.string(),
    newCustomerName: z.string().trim(),
    description: z
      .string()
      .trim()
      .refine((value) => value.length <= DESCRIPTION_MAX_LENGTH, {
        message: "Use at most 500 characters",
        params: { i18n: "noteTooLong" },
      }),
  };
}

function looseShape() {
  return {
    type: transactionTypeSchema,
    assetId: z.string(),
    newAssetName: z.string(),
    newAssetReference: referencePickSchema,
    newAssetCategoryId: z.string(),
    quantity: z.string(),
    total: z.string(),
    occurredOn: z.string(),
    serviceId: z.string(),
    newServiceName: z.string(),
    newServiceReference: referencePickSchema,
    newServiceTypeId: z.string(),
    startedAt: z.string(),
    status: serviceStatusSchema,
    pricing: servicePricingSchema,
    price: z.string(),
    hours: z.string(),
    completedAt: z.string(),
  };
}

function buildAssetSchema(locale: Locale) {
  return z
    .object({
      ...looseShape(),
      ...sharedShape(),
      newAssetName: z.string().trim(),
      quantity: z.string().refine((value) => parseQuantityInput(value, locale) !== null, {
        message: "Enter a whole number above zero",
        params: { i18n: "enterWholeNumber" },
      }),
      total: z
        .string()
        .refine(
          (value) => {
            const parsed = parseMoneyInput(value, locale);

            return parsed !== null && Number(parsed) > 0;
          },
          { message: "Enter an amount above zero, like 1,234.56", params: { i18n: "enterAmountAboveZero" } },
        )
        .refine((value) => Number(parseMoneyInput(value, locale)) <= MAX_AMOUNT, {
          message: "The amount is too large",
          params: { i18n: "amountTooLarge" },
        }),
      occurredOn: z.string().refine((value) => value.length >= 1, {
        message: "Choose a date",
        params: { i18n: "chooseDate" },
      }),
    })
    .superRefine((values, context) => {
      if (!values.assetId && !values.newAssetName && !values.newAssetReference) {
        context.addIssue({
          code: "custom",
          path: ["assetId"],
          message: "Choose an asset",
          params: { i18n: "chooseAsset" },
        });
      }

      if (values.newAssetName && !values.newAssetCategoryId) {
        context.addIssue({
          code: "custom",
          path: ["newAssetCategoryId"],
          message: "Choose a category",
          params: { i18n: "chooseCategory" },
        });
      }
    });
}

function buildServiceSchema(locale: Locale) {
  return z
    .object({
      ...looseShape(),
      ...sharedShape(),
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

      if (!values.serviceId && !values.newServiceName && !values.newServiceReference) {
        issue("serviceId", "chooseService");
      }

      if (values.newServiceName && !values.newServiceTypeId) {
        issue("newServiceTypeId", "chooseCategory");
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

function serviceDefaults(startedAt: string) {
  return {
    serviceId: "",
    newServiceName: "",
    newServiceReference: null,
    newServiceTypeId: "",
    startedAt,
    status: "IN_PROGRESS" as const,
    pricing: "FIXED" as const,
    price: "",
    hours: "",
    completedAt: "",
  };
}

function assetEditDefaults(transaction: AssetTransactionDto, locale: Locale): TransactionFormValues {
  return {
    ...createDefaults(transaction.gameId, transaction.occurredOn),
    type: transaction.type,
    accountId: transaction.accountId ?? "",
    serverId: transaction.serverId ?? "",
    assetId: transaction.assetId,
    customerId: transaction.customerId ?? "",
    quantity: String(transaction.quantity),
    total: formatMoney(transaction.total, locale),
    description: transaction.description ?? "",
  };
}

function serviceEditDefaults(transaction: ServiceTransactionDto, locale: Locale): TransactionFormValues {
  const minutes = transaction.billableMinutes;

  return {
    ...createDefaults(transaction.gameId, transaction.startedAt),
    accountId: transaction.accountId ?? "",
    serverId: transaction.serverId ?? "",
    customerId: transaction.customerId ?? "",
    description: transaction.description ?? "",
    serviceId: transaction.serviceId,
    startedAt: transaction.startedAt,
    status: transaction.status,
    pricing: transaction.pricing,
    price: formatMoney(transaction.price, locale),
    hours: minutes === null ? "" : formatHours(minutes, locale),
    completedAt: transaction.completedAt ?? "",
  };
}

function sharedFields(values: TransactionFormValues, locale: Locale): Shared {
  return {
    type: values.type,
    gameId: values.gameId,
    accountId: values.accountId || undefined,
    serverId: values.serverId || undefined,
    quantity: parseQuantityInput(values.quantity, locale) ?? 0,
    total: parseMoneyInput(values.total, locale) ?? "0",
    occurredOn: values.occurredOn,
    description: values.description || undefined,
  };
}

function serviceFields(values: TransactionFormValues, locale: Locale) {
  const hourly = values.pricing === "HOURLY";
  const minutes = hourly ? parseHours(values.hours) : undefined;

  return {
    recordKind: "SERVICE" as const,
    gameId: values.gameId,
    accountId: values.accountId || undefined,
    serverId: values.serverId || undefined,
    status: values.status,
    pricing: values.pricing,
    price: parseMoneyInput(values.price, locale) ?? "0",
    billableMinutes: minutes,
    startedAt: values.startedAt,
    completedAt: values.status === "COMPLETED" ? values.completedAt : undefined,
    description: values.description || undefined,
  };
}

function assetFields({ assetId, newAssetName, newAssetReference, newAssetCategoryId }: TransactionFormValues) {
  if (assetId) {
    return { assetId };
  }

  return newAssetReference
    ? { newAsset: { ...toReferenceInput(newAssetReference), categoryId: newAssetCategoryId || undefined } }
    : { newAsset: { name: newAssetName, categoryId: newAssetCategoryId } };
}

function serviceChoice({ serviceId, newServiceName, newServiceReference, newServiceTypeId }: TransactionFormValues) {
  if (serviceId) {
    return { serviceId };
  }

  return newServiceReference
    ? { newService: { ...toReferenceInput(newServiceReference), serviceTypeId: newServiceTypeId || undefined } }
    : { newService: { name: newServiceName, serviceTypeId: newServiceTypeId } };
}

function serverFields({ newServerReference }: TransactionFormValues) {
  return newServerReference ? { newServer: toReferenceInput(newServerReference) } : {};
}

function customerFields({ customerId, newCustomerName }: TransactionFormValues) {
  if (customerId) {
    return { customerId };
  }

  return newCustomerName ? { newCustomer: { name: newCustomerName } } : {};
}
