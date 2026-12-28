import type { Asset, Category, InventoryStock } from "@naji/schemas";
import type { ComponentProps } from "react";
import { Controller, type FieldErrors, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { CreatableCombobox } from "@/components/ui/creatable-combobox";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field, FieldControl } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NewEntryCategorySelect } from "@/features/catalog/categories/new-entry-category-select";
import { SaleStock, type SaleStockStatus } from "@/features/transactions/form/sale-stock";
import type { TransactionFormValues } from "@/features/transactions/form/transaction-values";
import { useFormat } from "@/shared/i18n/use-format";

type AssetFieldsProps = {
  form: UseFormReturn<TransactionFormValues>;
  errors: FieldErrors<TransactionFormValues>;
  assets: Asset[];
  categories: Category[];
  optionStock: ComponentProps<typeof CreatableCombobox>["optionDetails"];
  saleStock: SaleStockStatus | undefined;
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
  const { money } = useFormat();
  const { control, setValue, clearErrors } = form;
  const newAssetName = useWatch({ control, name: "newAssetName" });

  function changeAsset(id: string) {
    setValue("newAssetName", "");
    setValue("newAssetCategoryId", "");
    setValue("assetId", id, { shouldDirty: true, shouldValidate: true });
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
                noOptionsText={allowCreate ? t("noAssetsYet") : undefined}
                value={field.value}
                pendingName={newAssetName}
                options={assets}
                optionDetails={optionStock}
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
              <NewEntryCategorySelect
                id="tx-category"
                label={t("category")}
                placeholder={t("chooseCategory")}
                categories={categories}
                value={field.value}
                triggerRef={field.ref}
                onChange={field.onChange}
              />
            )}
          />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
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
        {saleStock && <SaleStock stock={saleStock} onSelect={onStockSelect} />}
      </div>
    </>
  );
}
