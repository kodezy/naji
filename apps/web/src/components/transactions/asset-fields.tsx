import type { Asset, Category, InventoryStock } from "@naji/schemas";
import type { ComponentProps } from "react";
import { Controller, type FieldErrors, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import type { CreatableCombobox } from "@/components/catalog/creatable-combobox";
import { ReferenceCombobox } from "@/components/catalog/reference-combobox";
import { NewEntryCategorySelect } from "@/components/categories/new-entry-category-select";
import { SaleStock, type SaleStockStatus } from "@/components/transactions/sale-stock";
import type { TransactionFormValues } from "@/components/transactions/transaction-values";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field, FieldControl } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useFormat } from "@/shared/i18n/use-format";
import type { ReferencePick } from "@/shared/reference/reference-pick";

type AssetFieldsProps = {
  form: UseFormReturn<TransactionFormValues>;
  errors: FieldErrors<TransactionFormValues>;
  assets: Asset[];
  categories: Category[];
  optionStock: ComponentProps<typeof CreatableCombobox>["optionStock"];
  saleStock: SaleStockStatus | undefined;
  hasGame: boolean;
  referenceGameId: string | null;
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
    referenceGameId,
    allowCreate,
    maskTotal,
    onTotalPaste,
    onStockSelect,
  } = props;
  const { t } = useTranslation("transactions");
  const { money } = useFormat();
  const { control, setValue, clearErrors } = form;
  const [newAssetName, newAssetReference] = useWatch({ control, name: ["newAssetName", "newAssetReference"] });

  function changeAsset(id: string) {
    setValue("newAssetName", "");
    setValue("newAssetReference", null);
    setValue("newAssetCategoryId", "");
    setValue("assetId", id, { shouldDirty: true, shouldValidate: true });
  }

  function createAsset(name: string) {
    clearErrors("assetId");
    setValue("assetId", "", { shouldDirty: true });
    setValue("newAssetReference", null);
    setValue("newAssetName", name, { shouldDirty: true, shouldValidate: true });
  }

  function pickAsset(pick: ReferencePick) {
    clearErrors(["assetId", "newAssetCategoryId"]);
    setValue("assetId", "", { shouldDirty: true });
    setValue("newAssetName", "");
    setValue("newAssetCategoryId", "");
    setValue("newAssetReference", pick, { shouldDirty: true });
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
              <ReferenceCombobox
                kind="assets"
                referenceGameId={referenceGameId}
                picked={newAssetReference}
                id="tx-asset"
                label={t("asset")}
                placeholder={t("searchOrCreateAsset")}
                searchPlaceholder={t("searchAsset")}
                createLabel={(name) => t("createNamed", { name })}
                newLabel={(name) => t("newNamed", { name })}
                emptyText={t("noResults")}
                value={field.value}
                pendingName={newAssetName}
                records={assets}
                optionStock={optionStock}
                allowCreate={allowCreate}
                disabled={!hasGame}
                triggerRef={field.ref}
                onSelect={changeAsset}
                onPick={pickAsset}
                onCreate={createAsset}
              />
            </FieldControl>
          )}
        />
      </Field>
      {(newAssetName || newAssetReference) && (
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
                picked={newAssetReference?.category}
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
