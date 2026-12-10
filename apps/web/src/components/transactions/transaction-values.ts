import {
  type CreateTransactionInput,
  type Suggestion,
  type TransactionDto,
  type TransactionType,
  transactionTypeSchema,
  type UpdateTransactionInput,
} from "@naji/schemas";
import { z } from "zod";

import { formatMoney, parseMoneyInput } from "@/shared/format/money";
import type { Locale } from "@/shared/i18n/locale";

const GROUPED_QUANTITY_BR = /^\d{1,3}(\.\d{3})+$/;
const GROUPED_QUANTITY_US = /^\d{1,3}(,\d{3})+$/;
const PLAIN_QUANTITY = /^\d+$/;

type Shared = Omit<UpdateTransactionInput, "assetId" | "customerId">;

export type TransactionFormValues = {
  type: TransactionType;
  gameId: string;
  accountId: string;
  worldId: string;
  assetId: string;
  newAssetName: string;
  newAssetCategoryId: string;
  customerId: string;
  newCustomerName: string;
  quantity: string;
  total: string;
  occurredOn: string;
  description: string;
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

export function buildFormSchema(locale: Locale) {
  return z
    .object({
      type: transactionTypeSchema,
      gameId: z.string().min(1, "Choose a game"),
      accountId: z.string(),
      worldId: z.string(),
      assetId: z.string(),
      newAssetName: z.string().trim(),
      newAssetCategoryId: z.string(),
      customerId: z.string(),
      newCustomerName: z.string().trim(),
      quantity: z
        .string()
        .refine((value) => parseQuantityInput(value, locale) !== null, "Enter a whole number above zero"),
      total: z.string().refine((value) => {
        const parsed = parseMoneyInput(value, locale);

        return parsed !== null && Number(parsed) > 0;
      }, "Enter an amount above zero, like 1.234,56"),
      occurredOn: z.string().min(1, "Choose a date"),
      description: z.string().trim().max(500, "Use at most 500 characters"),
    })
    .superRefine((values, context) => {
      if (!values.assetId && !values.newAssetName) {
        context.addIssue({ code: "custom", path: ["assetId"], message: "Choose an asset" });
      }

      if (values.newAssetName && !values.newAssetCategoryId) {
        context.addIssue({ code: "custom", path: ["newAssetCategoryId"], message: "Choose a category" });
      }
    });
}

export function createDefaults(suggestion: Suggestion | undefined, today: string): TransactionFormValues {
  return {
    type: "BUY",
    gameId: suggestion?.gameId ?? "",
    accountId: "",
    worldId: "",
    assetId: "",
    newAssetName: "",
    newAssetCategoryId: "",
    customerId: "",
    newCustomerName: "",
    quantity: "1",
    total: "",
    occurredOn: today,
    description: "",
  };
}

export function editDefaults(transaction: TransactionDto, locale: Locale): TransactionFormValues {
  return {
    type: transaction.type,
    gameId: transaction.gameId,
    accountId: transaction.accountId ?? "",
    worldId: transaction.worldId ?? "",
    assetId: transaction.assetId,
    newAssetName: "",
    newAssetCategoryId: "",
    customerId: transaction.customerId ?? "",
    newCustomerName: "",
    quantity: String(transaction.quantity),
    total: formatMoney(transaction.total, locale),
    occurredOn: transaction.occurredOn,
    description: transaction.description ?? "",
  };
}

export function toCreateInput(values: TransactionFormValues, locale: Locale): CreateTransactionInput {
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

export function toUpdateInput(values: TransactionFormValues, locale: Locale): UpdateTransactionInput {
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
    worldId: values.worldId || undefined,
    quantity: parseQuantityInput(values.quantity, locale) ?? 0,
    total: parseMoneyInput(values.total, locale) ?? "0",
    occurredOn: values.occurredOn,
    description: values.description || undefined,
  };
}
