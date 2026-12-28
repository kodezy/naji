import {
  DESCRIPTION_MAX_LENGTH,
  type ServicePricing,
  type ServiceStatus,
  servicePricingSchema,
  serviceStatusSchema,
  type TransactionDto,
  type TransactionType,
  transactionTypeSchema,
} from "@naji/schemas";
import { z } from "zod";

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
  serviceId: string;
  newServiceName: string;
  newServiceCategoryId: string;
  startedAt: string;
  status: ServiceStatus;
  pricing: ServicePricing;
  price: string;
  hours: string;
  completedAt: string;
};

export function formShape() {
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
    type: transactionTypeSchema,
    assetId: z.string(),
    newAssetName: z.string(),
    newAssetCategoryId: z.string(),
    quantity: z.string(),
    total: z.string(),
    occurredOn: z.string(),
    serviceId: z.string(),
    newServiceName: z.string(),
    newServiceCategoryId: z.string(),
    startedAt: z.string(),
    status: serviceStatusSchema,
    pricing: servicePricingSchema,
    price: z.string(),
    hours: z.string(),
    completedAt: z.string(),
  };
}

export function sharedEditValues(transaction: TransactionDto) {
  return {
    accountId: transaction.accountId ?? "",
    serverId: transaction.serverId ?? "",
    customerId: transaction.customerId ?? "",
    description: transaction.description ?? "",
  };
}

export function sharedFields({ gameId, accountId, serverId, description }: TransactionFormValues) {
  return {
    gameId,
    accountId: accountId || undefined,
    serverId: serverId || undefined,
    description: description || undefined,
  };
}

export function customerFields({ customerId, newCustomerName }: TransactionFormValues) {
  if (customerId) {
    return { customerId };
  }

  return newCustomerName ? { newCustomer: { name: newCustomerName } } : {};
}
