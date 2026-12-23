import type { Asset, Category, InventoryStock } from "@naji/schemas";
import { TriangleAlert } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { Controller, type FieldErrors, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { stockPlace } from "@/components/inventory/stock-place";
import { CreatableCombobox } from "@/components/transactions/creatable-combobox";
import type { TransactionFormValues } from "@/components/transactions/transaction-values";
import { Button } from "@/components/ui/button";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field, FieldControl } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useFormat } from "@/shared/i18n/use-format";

type SaleStock = { loading: boolean; available: number | undefined; excess: number; elsewhere: InventoryStock[] };

type AssetFieldsProps = {
  form: UseFormReturn<TransactionFormValues>;
  errors: FieldErrors<TransactionFormValues>;
  assets: Asset[];
  categories: Category[];
  optionStock: ComponentProps<typeof CreatableCombobox>["optionStock"];
  saleStock: SaleStock | undefined;
  hasGame: boolean;
  allowCreate: boolean;
  maskTotal: (value: string, inputType: string, onChange: (next: string) => void) => void;
  onTotalPaste: () => void;
  onStockSelect: (stock: InventoryStock) => void;
};

export function AssetFields(props: AssetFieldsProps) {
  const {
    form,
    errors,
    assets,
    categories,
    optionStock,
    saleStock,
    hasGame,
    allowCreate,
    maskTotal,
    onTotalPaste,
    onStockSelect,
  } = props;
  const { t } = useTranslation("transactions");
  const { money, quantity: formatQuantity } = useFormat();
  const { control, setValue, clearErrors } = form;
  const newAssetName = useWatch({ control, name: "newAssetName" });

  function changeAsset(id: string) {
    setValue("assetId", id, { shouldDirty: true, shouldValidate: true });
    setValue("newAssetName", "");
    setValue("newAssetCategoryId", "");
  }

  function createAsset(name: string) {
    clearErrors("assetId");
    setValue("assetId", "", { shouldDirty: true });
    setValue("newAssetName", name, { shouldDirty: true, shouldValidate: true });
  }

  return (
    <>
      <Field label={t("date")} htmlFor="tx-date" error={errors.occurredOn?.message}>
        <Controller
          control={control}
          name="occurredOn"
          render={({ field }) => (
            <DateTimePicker
              id="tx-date"
              value={field.value}
              invalid={Boolean(errors.occurredOn)}
              triggerRef={field.ref}
              onChange={(next) => setValue("occurredOn", next, { shouldDirty: true, shouldValidate: true })}
            />
          )}
        />
      </Field>
      <Field label={t("asset")} htmlFor="tx-asset" error={errors.assetId?.message}>
        <Controller
          control={control}
          name="assetId"
          render={({ field }) => (
            <FieldControl>
              <CreatableCombobox
                id="tx-asset"
                label={t("asset")}
                placeholder={t("searchOrCreateAsset")}
                searchPlaceholder={t("searchAsset")}
                createLabel={(name) => t("createNamed", { name })}
                newLabel={(name) => t("newNamed", { name })}
                emptyText={t("noResults")}
                value={field.value}
                pendingName={newAssetName}
                options={assets}
                optionStock={optionStock}
                allowCreate={allowCreate}
                disabled={!hasGame}
                triggerRef={field.ref}
                onSelect={changeAsset}
                onCreate={createAsset}
              />
            </FieldControl>
          )}
        />
      </Field>
      {newAssetName && (
        <Field label={t("category")} htmlFor="tx-category" error={errors.newAssetCategoryId?.message}>
          <Controller
            control={control}
            name="newAssetCategoryId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <FieldControl>
                  <SelectTrigger id="tx-category" ref={field.ref} aria-label={t("category")} className="w-full">
                    <SelectValue placeholder={t("chooseCategory")} />
                  </SelectTrigger>
                </FieldControl>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("quantity")} htmlFor="tx-quantity" error={errors.quantity?.message}>
          <FieldControl>
            <Input
              id="tx-quantity"
              inputMode="numeric"
              autoComplete="off"
              onFocus={(event) => event.target.select()}
              {...form.register("quantity")}
            />
          </FieldControl>
          {saleStock && (saleStock.loading || saleStock.available !== undefined) && (
            <div className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
              <span role="status">
                {saleStock.loading && t("checkingStock")}
                {saleStock.available !== undefined &&
                  t("availableStock", { count: saleStock.available, value: formatQuantity(saleStock.available) })}
              </span>
              {saleStock.excess > 0 && (
                <SaleStockWarning
                  label={t("stockWarning")}
                  message={t("stockExceeded", { count: saleStock.excess, value: formatQuantity(saleStock.excess) })}
                />
              )}
              <StockElsewhere stocks={saleStock.elsewhere} onSelect={onStockSelect} />
            </div>
          )}
        </Field>
        <Field label={t("total")} htmlFor="tx-total" error={errors.total?.message}>
          <Controller
            control={control}
            name="total"
            render={({ field }) => (
              <FieldControl>
                <Input
                  id="tx-total"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={money("0")}
                  value={field.value}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  onPaste={onTotalPaste}
                  onChange={(event) =>
                    maskTotal(
                      event.target.value,
                      "inputType" in event.nativeEvent ? String(event.nativeEvent.inputType) : "",
                      field.onChange,
                    )
                  }
                />
              </FieldControl>
            )}
          />
        </Field>
      </div>
    </>
  );
}

type StockElsewhereProps = { stocks: InventoryStock[]; onSelect: (stock: InventoryStock) => void };

function StockElsewhere({ stocks: [largest, ...others], onSelect }: StockElsewhereProps) {
  const { t } = useTranslation("transactions");
  const { quantity: formatQuantity } = useFormat();

  if (!largest) {
    return null;
  }

  const value = formatQuantity(largest.quantity);
  const place = stockPlace(largest);

  return (
    <span className="flex flex-wrap items-center gap-x-1">
      <Button
        type="button"
        variant="link"
        className="h-auto min-h-6 shrink p-0 text-left text-xs whitespace-normal md:h-auto md:p-0"
        onClick={() => onSelect(largest)}
      >
        {place ? t("stockElsewhere", { value, place }) : t("stockWithoutAccount", { value })}
      </Button>
      {others.length > 0 && t("otherStocks", { value: formatQuantity(others.length) })}
    </span>
  );
}

function SaleStockWarning({ label, message }: { label: string; message: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-description={message}
          className="grid size-6 place-items-center rounded text-loss focus-visible:outline-2 focus-visible:outline-ring"
          onClick={(event) => {
            event.preventDefault();
            setOpen(true);
          }}
        >
          <TriangleAlert aria-hidden="true" className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{message}</TooltipContent>
    </Tooltip>
  );
}
