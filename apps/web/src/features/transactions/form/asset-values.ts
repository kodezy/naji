import {
  type AssetTransactionDto,
  type CreateAssetTransactionInput,
  type Locale,
  MAX_AMOUNT,
  type UpdateAssetTransactionInput,
} from "@naji/schemas";
import { z } from "zod";

import {
  customerFields,
  formShape,
  sharedEditValues,
  sharedFields,
  type TransactionFormValues,
} from "@/features/transactions/form/shared-values";
import { formatMoney, parseMoneyInput } from "@/shared/format/money";

const GROUPED_QUANTITY_BR = /^\d{1,3}(\.\d{3})+$/;
const GROUPED_QUANTITY_US = /^\d{1,3}(,\d{3})+$/;
const PLAIN_QUANTITY = /^\d+$/;

export function parseQuantityInput(text: string, locale: Locale): number | null {
  const cleaned = text.trim();
  const grouped = locale === "pt-BR" ? GROUPED_QUANTITY_BR : GROUPED_QUANTITY_US;

  if (!grouped.test(cleaned) && !PLAIN_QUANTITY.test(cleaned)) {
    return null;
  }

  const value = Number(cleaned.replaceAll(locale === "pt-BR" ? "." : ",", ""));

  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function buildAssetSchema(locale: Locale) {
  return z
    .object({
      ...formShape(),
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

export function assetDefaults(occurredOn: string) {
  return {
    type: "BUY" as const,
    assetId: "",
    newAssetName: "",
    newAssetCategoryId: "",
    quantity: "1",
    total: "",
    occurredOn,
  };
}

export function assetEditValues(transaction: AssetTransactionDto, locale: Locale) {
  return {
    ...sharedEditValues(transaction),
    type: transaction.type,
    assetId: transaction.assetId,
    quantity: String(transaction.quantity),
    total: formatMoney(transaction.total, locale),
  };
}

export function toAssetCreateInput(values: TransactionFormValues, locale: Locale): CreateAssetTransactionInput {
  return { ...assetFields(values, locale), ...assetChoice(values), ...customerFields(values) };
}

export function toAssetUpdateInput(values: TransactionFormValues, locale: Locale): UpdateAssetTransactionInput {
  return { ...assetFields(values, locale), assetId: values.assetId, customerId: values.customerId || undefined };
}

function assetFields(values: TransactionFormValues, locale: Locale) {
  return {
    ...sharedFields(values),
    type: values.type,
    quantity: parseQuantityInput(values.quantity, locale) ?? 0,
    total: parseMoneyInput(values.total, locale) ?? "0",
    occurredOn: values.occurredOn,
  };
}

function assetChoice({ assetId, newAssetName, newAssetCategoryId }: TransactionFormValues) {
  return assetId ? { assetId } : { newAsset: { name: newAssetName, categoryId: newAssetCategoryId } };
}
