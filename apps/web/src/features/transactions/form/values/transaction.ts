import type { Locale, RecordKind, TransactionDto } from "@naji/schemas";

import { assetDefaults, assetEditValues, buildAssetSchema } from "@/features/transactions/form/values/asset";
import { buildServiceSchema, serviceDefaults, serviceEditValues } from "@/features/transactions/form/values/service";
import type { TransactionFormValues } from "@/features/transactions/form/values/shared";

export function buildFormSchema(locale: Locale, kind: RecordKind) {
  return kind === "SERVICE" ? buildServiceSchema(locale) : buildAssetSchema(locale);
}

export function createDefaults(gameId: string, today: string): TransactionFormValues {
  return {
    gameId,
    accountId: "",
    serverId: "",
    customerId: "",
    newCustomerName: "",
    description: "",
    ...assetDefaults(today),
    ...serviceDefaults(today),
  };
}

export function editDefaults(transaction: TransactionDto, locale: Locale): TransactionFormValues {
  return transaction.recordKind === "SERVICE"
    ? { ...createDefaults(transaction.gameId, transaction.startedAt), ...serviceEditValues(transaction, locale) }
    : { ...createDefaults(transaction.gameId, transaction.occurredOn), ...assetEditValues(transaction, locale) };
}

export function withSavedRecords(values: TransactionFormValues, saved: TransactionDto): TransactionFormValues {
  return {
    ...values,
    ...(saved.recordKind === "SERVICE" ? { serviceId: saved.serviceId } : { assetId: saved.assetId }),
    serverId: saved.serverId ?? "",
    newAssetName: "",
    newAssetCategoryId: "",
    newServiceName: "",
    newServiceCategoryId: "",
    customerId: saved.customerId ?? "",
    newCustomerName: "",
  };
}
