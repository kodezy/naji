import {
  type AssetTransactionDto,
  type CreateAssetTransactionInput,
  type CreateServiceTransactionInput,
  DESCRIPTION_MAX_LENGTH,
  MAX_BILLABLE_MINUTES,
  MAX_SERVICE_AMOUNT,
  type RecordKind,
  type ServicePricing,
  type ServiceStatus,
  type ServiceTransactionDto,
  type TransactionDto,
  type TransactionType,
  transactionTypeSchema,
  type UpdateAssetTransactionInput,
  type UpdateServiceTransactionInput,
} from "@naji/schemas";
import { z } from "zod";

import { hourlyTotal, totalMinutes } from "@/components/transactions/service-total";
import { formatMoney, parseMoneyInput } from "@/shared/format/money";
import type { Locale } from "@/shared/i18n/locale";

const GROUPED_QUANTITY_BR = /^\d{1,3}(\.\d{3})+$/;
const GROUPED_QUANTITY_US = /^\d{1,3}(,\d{3})+$/;
const PLAIN_QUANTITY = /^\d+$/;

type Shared = Omit<UpdateAssetTransactionInput, "assetId" | "customerId">;

export type TransactionFormValues = {
  type: TransactionType;
  gameId: string;
  accountId: string;
  serverId: string;
  assetId: string;
  newAssetName: string;
  newAssetCategoryId: string;
  customerId: string;
  newCustomerName: string;
  quantity: string;
  total: string;
  occurredOn: string;
  description: string;
  serviceTypeId: string;
  startedAt: string;
  status: ServiceStatus;
  pricing: ServicePricing;
  price: string;
  hours: string;
  minutes: string;
  completedAt: string;
};

export function parseQuantityInput(text: string, locale: Locale): number | null {
  const cleaned = text.trim();
  const grouped = locale === "pt-BR" ? GROUPED_QUANTITY_BR : GROUPED_QUANTITY_US;

  if (!grouped.test(cleaned) && !PLAIN_QUANTITY.test(cleaned)) {
    return null;
  }

  const value = Number(cleaned.replaceAll(locale === "pt-BR" ? "." : ",", ""));

  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function sharedShape() {
  return {
    gameId: z.string().refine((value) => value.length >= 1, {
      message: "Choose a game",
      params: { i18n: "chooseGame" },
    }),
    accountId: z.string(),
    serverId: z.string(),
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
    newAssetCategoryId: z.string(),
    quantity: z.string(),
    total: z.string(),
    occurredOn: z.string(),
    serviceTypeId: z.string(),
    startedAt: z.string(),
    status: z.enum(["IN_PROGRESS", "COMPLETED", "CANCELED"]),
    pricing: z.enum(["FIXED", "HOURLY"]),
    price: z.string(),
    hours: z.string(),
    minutes: z.string(),
    completedAt: z.string(),
  };
}

export function buildFormSchema(locale: Locale, kind: RecordKind = "ASSET") {
  return kind === "SERVICE" ? buildServiceSchema(locale) : buildAssetSchema(locale);
}

function buildAssetSchema(locale: Locale) {
  return z
    .object({
      ...looseShape(),
      ...sharedShape(),
      type: transactionTypeSchema,
      assetId: z.string(),
      newAssetName: z.string().trim(),
      newAssetCategoryId: z.string(),
      quantity: z.string().refine((value) => parseQuantityInput(value, locale) !== null, {
        message: "Enter a whole number above zero",
        params: { i18n: "enterWholeNumber" },
      }),
      total: z.string().refine(
        (value) => {
          const parsed = parseMoneyInput(value, locale);

          return parsed !== null && Number(parsed) > 0;
        },
        { message: "Enter an amount above zero, like 1,234.56", params: { i18n: "enterAmountAboveZero" } },
      ),
      occurredOn: z.string().refine((value) => value.length >= 1, {
        message: "Choose a date",
        params: { i18n: "chooseDate" },
      }),
    })
    .superRefine((values, context) => {
      if (!values.assetId && !values.newAssetName) {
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
      serviceTypeId: z.string().refine((value) => value.length >= 1, {
        message: "Choose a category",
        params: { i18n: "chooseCategory" },
      }),
      startedAt: z.string().refine((value) => value.length >= 1, {
        message: "Choose when the work started",
        params: { i18n: "chooseStart" },
      }),
      status: z.enum(["IN_PROGRESS", "COMPLETED", "CANCELED"]),
      pricing: z.enum(["FIXED", "HOURLY"]),
      price: z.string(),
      hours: z.string(),
      minutes: z.string(),
      completedAt: z.string(),
    })
    .superRefine((values, context) => {
      const issue = (path: string, i18n: string) =>
        context.addIssue({ code: "custom", path: [path], message: i18n, params: { i18n } });
      const price = parseMoneyInput(values.price, locale);
      const completed = values.status === "COMPLETED";
      const hourly = values.pricing === "HOURLY";

      if (price === null || Number(price) <= 0) {
        issue("price", "enterAmountAboveZero");
      } else if (Number(price) > MAX_SERVICE_AMOUNT) {
        issue("price", "amountTooLarge");
      }

      const minutes = hourly ? totalMinutes(values.hours, values.minutes) : undefined;
      const minutesField = values.hours.trim() === "" && values.minutes.trim() !== "" ? "minutes" : "hours";

      if (hourly && minutes !== undefined && Number.isNaN(minutes)) {
        issue(minutesField, "durationInvalid");
      } else if (hourly && minutes !== undefined && Number(values.minutes || 0) > 59) {
        issue("minutes", "durationInvalid");
      } else if (hourly && minutes !== undefined && minutes > MAX_BILLABLE_MINUTES) {
        issue("hours", "durationTooLong");
      } else if (hourly && completed && (minutes === undefined || minutes < 1)) {
        issue("hours", "enterDuration");
      } else if (hourly && completed && price && hourlyTotal(price, minutes ?? 0) === "0.00") {
        issue("price", "totalRoundsToZero");
      } else if (hourly && completed && price && Number(hourlyTotal(price, minutes ?? 0)) > MAX_SERVICE_AMOUNT) {
        issue("price", "amountTooLarge");
      }

      if (completed && !values.completedAt) {
        issue("completedAt", "chooseCompletion");
      } else if (completed && values.startedAt && values.completedAt < values.startedAt) {
        issue("completedAt", "completionBeforeStart");
      }
    });
}

export function createDefaults(gameId: string, today: string): TransactionFormValues {
  return {
    type: "BUY",
    gameId,
    accountId: "",
    serverId: "",
    assetId: "",
    newAssetName: "",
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

function serviceDefaults(startedAt: string) {
  return {
    serviceTypeId: "",
    startedAt,
    status: "IN_PROGRESS" as ServiceStatus,
    pricing: "FIXED" as ServicePricing,
    price: "",
    hours: "",
    minutes: "",
    completedAt: "",
  };
}

export function editDefaults(transaction: TransactionDto, locale: Locale): TransactionFormValues {
  return transaction.recordKind === "SERVICE"
    ? serviceEditDefaults(transaction, locale)
    : assetEditDefaults(transaction, locale);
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
    serviceTypeId: transaction.serviceTypeId,
    startedAt: transaction.startedAt,
    status: transaction.status,
    pricing: transaction.pricing,
    price: formatMoney(transaction.price, locale),
    hours: minutes === null ? "" : String(Math.floor(minutes / 60)),
    minutes: minutes === null ? "" : String(minutes % 60),
    completedAt: transaction.completedAt ?? "",
  };
}

export function toCreateInput(values: TransactionFormValues, locale: Locale): CreateAssetTransactionInput {
  const asset = values.assetId
    ? { assetId: values.assetId }
    : { newAsset: { name: values.newAssetName, categoryId: values.newAssetCategoryId } };
  const customer = values.customerId
    ? { customerId: values.customerId }
    : values.newCustomerName
      ? { newCustomer: { name: values.newCustomerName } }
      : {};

  return { ...sharedFields(values, locale), ...asset, ...customer };
}

export function toUpdateInput(values: TransactionFormValues, locale: Locale): UpdateAssetTransactionInput {
  return {
    ...sharedFields(values, locale),
    assetId: values.assetId,
    customerId: values.customerId || undefined,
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

export function toServiceCreateInput(values: TransactionFormValues, locale: Locale): CreateServiceTransactionInput {
  const customer = values.customerId
    ? { customerId: values.customerId }
    : values.newCustomerName
      ? { newCustomer: { name: values.newCustomerName } }
      : {};

  return { ...serviceFields(values, locale), ...customer };
}

export function toServiceUpdateInput(values: TransactionFormValues, locale: Locale): UpdateServiceTransactionInput {
  return { ...serviceFields(values, locale), customerId: values.customerId || undefined };
}

function serviceFields(values: TransactionFormValues, locale: Locale) {
  const hourly = values.pricing === "HOURLY";
  const minutes = hourly ? totalMinutes(values.hours, values.minutes) : undefined;

  return {
    recordKind: "SERVICE" as const,
    gameId: values.gameId,
    serviceTypeId: values.serviceTypeId,
    accountId: values.accountId || undefined,
    serverId: values.serverId || undefined,
    status: values.status,
    pricing: values.pricing,
    price: parseMoneyInput(values.price, locale) ?? "0",
    billableMinutes: minutes === undefined || Number.isNaN(minutes) || minutes < 1 ? undefined : minutes,
    startedAt: values.startedAt,
    completedAt: values.status === "COMPLETED" ? values.completedAt : undefined,
    description: values.description || undefined,
  };
}
