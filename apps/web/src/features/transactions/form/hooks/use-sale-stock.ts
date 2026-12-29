import { type InventoryStock, isoDateTimeSchema, type RecordKind } from "@naji/schemas";
import { useEffect, useRef } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";

import { useInventoryBalance } from "@/features/transactions/api/use-inventory-balance";
import type { SaleStockStatus } from "@/features/transactions/form/components/sale-stock";
import { parseQuantityInput } from "@/features/transactions/form/values/asset";
import type { TransactionFormValues } from "@/features/transactions/form/values/shared";
import { useLocale } from "@/shared/i18n/store";

type Location = { accountId: string; serverId: string };

type SaleStockOptions = {
  form: UseFormReturn<TransactionFormValues>;
  kind: RecordKind;
  isEdit: boolean;
  paused: boolean;
};

export function useSaleStock({ form, kind, isEdit, paused }: SaleStockOptions) {
  const { control, getValues, setValue, setFocus } = form;
  const locale = useLocale();
  const chosenByHand = useRef(false);
  const filledForAsset = useRef<string>(undefined);
  const filledLocation = useRef<Location>(undefined);
  const stashedLocation = useRef<Location>(undefined);
  const [type, accountId, serverId, assetId, newAssetName, occurredOn, quantity] = useWatch({
    control,
    name: ["type", "accountId", "serverId", "assetId", "newAssetName", "occurredOn", "quantity"],
  });
  const isNewSale = !isEdit && kind === "ASSET" && type === "SELL";
  const balance = useInventoryBalance(
    {
      accountId: accountId || undefined,
      assetId: isNewSale ? assetId || undefined : undefined,
      occurredOn: isoDateTimeSchema.safeParse(occurredOn).data,
      serverId: serverId || undefined,
    },
    !paused,
  );
  const available = newAssetName ? 0 : balance.data?.quantityAtDate;
  const requested = parseQuantityInput(quantity, locale);
  const excess = available !== undefined && requested !== null ? requested - available : 0;
  const status: SaleStockStatus | undefined = isNewSale
    ? {
        loading: balance.isLoading,
        available,
        excess,
        elsewhere: excess > 0 ? otherStocks(balance.data?.stocks ?? [], accountId, serverId) : [],
      }
    : undefined;

  useEffect(() => {
    if (!isNewSale) {
      filledForAsset.current = undefined;

      return;
    }

    if (chosenByHand.current) {
      return;
    }

    const stock = soleStock(balance.data?.quantity, balance.data?.stocks);

    if (!stock || (available ?? 0) > 0 || !assetId || filledForAsset.current === assetId) {
      return;
    }

    filledForAsset.current = assetId;
    filledLocation.current = locationOf(stock);
    setValue("accountId", filledLocation.current.accountId, { shouldDirty: false });
    setValue("serverId", filledLocation.current.serverId, { shouldDirty: false });
  }, [isNewSale, assetId, balance.data, available, setValue]);

  function changeLocation(next: string, apply: (value: string) => void) {
    chosenByHand.current = true;
    filledLocation.current = undefined;
    stashedLocation.current = undefined;
    apply(next);
  }

  function selectStock(stock: InventoryStock) {
    const location = locationOf(stock);

    changeLocation(location.accountId, (next) => setValue("accountId", next, { shouldDirty: true }));
    setValue("serverId", location.serverId, { shouldDirty: true });
    setFocus("accountId");
  }

  function resetLocation() {
    chosenByHand.current = false;
    filledLocation.current = undefined;
    stashedLocation.current = undefined;
    setValue("accountId", "", { shouldDirty: true });
    setValue("serverId", "", { shouldDirty: true });
  }

  function stashLocation() {
    const filled = filledLocation.current;

    if (filled && getValues("accountId") === filled.accountId && getValues("serverId") === filled.serverId) {
      stashedLocation.current = filled;
      setValue("accountId", "", { shouldDirty: false });
      setValue("serverId", "", { shouldDirty: false });
    }
  }

  function restoreLocation() {
    const stashed = stashedLocation.current;

    stashedLocation.current = undefined;

    if (stashed && !getValues("accountId") && !getValues("serverId")) {
      setValue("accountId", stashed.accountId, { shouldDirty: false });
      setValue("serverId", stashed.serverId, { shouldDirty: false });
    }
  }

  return { status, changeLocation, selectStock, resetLocation, stashLocation, restoreLocation };
}

function locationOf(stock: InventoryStock): Location {
  return { accountId: stock.accountId ?? "", serverId: stock.serverId ?? "" };
}

function soleStock(quantity: number | undefined, stocks: InventoryStock[] | undefined) {
  return quantity === 0 && stocks?.length === 1 ? stocks[0] : undefined;
}

function otherStocks(stocks: InventoryStock[], accountId: string, serverId: string) {
  return stocks
    .filter((stock) => (stock.accountId ?? "") !== accountId || (stock.serverId ?? "") !== serverId)
    .sort((a, b) => b.quantity - a.quantity);
}
