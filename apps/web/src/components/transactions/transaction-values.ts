import {
  type CreateTransactionInput,
  type Suggestion,
  type TransactionDto,
  type TransactionType,
  transactionTypeSchema,
  type UpdateTransactionInput,
} from "@naji/schemas";
import { z } from "zod";

import { parseMoneyInput } from "@/shared/format/money";

const GROUPED_QUANTITY = /^\d{1,3}(\.\d{3})+$/;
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

export function parseQuantityInput(text: string): number | null {
  const cleaned = text.trim();

  if (!GROUPED_QUANTITY.test(cleaned) && !PLAIN_QUANTITY.test(cleaned)) {
    return null;
  }

  const value = Number(cleaned.replaceAll(".", ""));

  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function buildFormSchema({ needsWorld }: { needsWorld: boolean }) {
  return z
    .object({
      type: transactionTypeSchema,
      gameId: z.string().min(1, "Choose a game"),
      accountId: z.string().min(1, "Choose an account"),
      worldId: z.string(),
      assetId: z.string(),
      newAssetName: z.string().trim(),
      newAssetCategoryId: z.string(),
      customerId: z.string(),
      newCustomerName: z.string().trim(),
      quantity: z.string().refine((value) => parseQuantityInput(value) !== null, "Enter a whole number above zero"),
      total: z.string().refine((value) => {
        const parsed = parseMoneyInput(value);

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

      if (needsWorld && !values.worldId) {
        context.addIssue({ code: "custom", path: ["worldId"], message: "Choose a world" });
      }
    });
}

export function createDefaults(suggestion: Suggestion | undefined, today: string): TransactionFormValues {
  return {
    type: "BUY",
    gameId: suggestion?.gameId ?? "",
    accountId: suggestion?.accountId ?? "",
    worldId: suggestion?.worldId ?? "",
    assetId: "",
    newAssetName: "",
    newAssetCategoryId: "",
    customerId: "",
    newCustomerName: "",
    quantity: "",
    total: "",
    occurredOn: today,
    description: "",
  };
}

export function editDefaults(transaction: TransactionDto): TransactionFormValues {
  return {
    type: transaction.type,
    gameId: transaction.gameId,
    accountId: transaction.accountId,
    worldId: transaction.worldId ?? "",
    assetId: transaction.assetId,
    newAssetName: "",
    newAssetCategoryId: "",
    customerId: transaction.customerId ?? "",
    newCustomerName: "",
    quantity: String(transaction.quantity),
    total: transaction.total.replace(".", ","),
    occurredOn: transaction.occurredOn,
    description: transaction.description ?? "",
  };
}

export function toCreateInput(values: TransactionFormValues, isCurrency: boolean): CreateTransactionInput {
  const asset = values.assetId
    ? { assetId: values.assetId }
    : { newAsset: { name: values.newAssetName, categoryId: values.newAssetCategoryId } };
  const customer = values.customerId
    ? { customerId: values.customerId }
    : values.newCustomerName
      ? { newCustomer: { name: values.newCustomerName } }
      : {};

  return { ...sharedFields(values, isCurrency), ...asset, ...customer };
}

export function toUpdateInput(values: TransactionFormValues, isCurrency: boolean): UpdateTransactionInput {
  return {
    ...sharedFields(values, isCurrency),
    assetId: values.assetId,
    customerId: values.customerId || undefined,
  };
}

function sharedFields(values: TransactionFormValues, isCurrency: boolean): Shared {
  return {
    type: values.type,
    gameId: values.gameId,
    accountId: values.accountId,
    worldId: isCurrency || !values.worldId ? undefined : values.worldId,
    quantity: parseQuantityInput(values.quantity) ?? 0,
    total: parseMoneyInput(values.total) ?? "0",
    occurredOn: values.occurredOn,
    description: values.description || undefined,
  };
}
