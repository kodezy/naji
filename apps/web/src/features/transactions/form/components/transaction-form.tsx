import type { RecordKind, TransactionDto, TransactionType } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, HandCoins, Package } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { CreatableCombobox } from "@/components/ui/creatable-combobox";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TransactionAttachments } from "@/features/transactions/attachments/components/transaction-attachments";
import {
  attachmentsAreDirty,
  attachmentsFromMedia,
  type FormAttachment,
  type Rejection,
  revokePreviews,
  stagedAttachment,
} from "@/features/transactions/attachments/utils/attachments";
import { AssetFields } from "@/features/transactions/form/components/asset-fields";
import { LocationFields } from "@/features/transactions/form/components/location-fields";
import { ServiceFields } from "@/features/transactions/form/components/service-fields";
import { useSaleStock } from "@/features/transactions/form/hooks/use-sale-stock";
import { type AttachmentChanges, useSaveTransaction } from "@/features/transactions/form/hooks/use-save-transaction";
import { toAssetCreateInput, toAssetUpdateInput } from "@/features/transactions/form/values/asset";
import { toServiceCreateInput, toServiceUpdateInput } from "@/features/transactions/form/values/service";
import type { TransactionFormValues } from "@/features/transactions/form/values/shared";
import {
  buildFormSchema,
  createDefaults,
  editDefaults,
  withSavedRecords,
} from "@/features/transactions/form/values/transaction";
import { ApiRequestError } from "@/shared/api/client";
import { isDuplicateName } from "@/shared/api/describe-error";
import {
  useAccounts,
  useAssets,
  useCategories,
  useCustomers,
  useGames,
  useServers,
  useServiceCategories,
  useServices,
} from "@/shared/api/use-collections";
import { useInventory } from "@/shared/api/use-inventory";
import { cn } from "@/shared/cn";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { toIsoDateTime } from "@/shared/format/date";
import { parseMoneyInput } from "@/shared/format/money";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";
import { useFormat } from "@/shared/i18n/use-format";

const FOCUS_ORDER = ["gameId", "assetId", "total"] as const;
const SERVICE_FOCUS_ORDER = ["gameId", "serviceId", "price"] as const;

type TransactionFormProps = {
  mode: "create" | "edit";
  transaction?: TransactionDto;
  initialKind?: RecordKind;
  initialGameId?: string;
  onDirtyChange: (dirty: boolean) => void;
  onDone: () => void;
};

export function TransactionForm({
  mode,
  transaction,
  initialKind = "ASSET",
  initialGameId = "",
  onDirtyChange,
  onDone,
}: TransactionFormProps) {
  const { t } = useTranslation("transactions");
  const { locale, money, quantity: formatQuantity } = useFormat();
  const previousLocale = useRef(locale);
  const isEdit = mode === "edit" && transaction !== undefined;
  const [kind, setKind] = useState<RecordKind>(isEdit ? transaction.recordKind : initialKind);
  const schema = useMemo(() => buildFormSchema(locale, kind), [locale, kind]);
  const gamesQuery = useGames();
  const games = gamesQuery.data ?? [];
  const accounts = useAccounts().data ?? [];
  const servers = useServers().data ?? [];
  const assetsQuery = useAssets();
  const assets = assetsQuery.data ?? [];
  const categories = useCategories().data ?? [];
  const servicesQuery = useServices();
  const services = servicesQuery.data ?? [];
  const serviceCategories = useServiceCategories().data ?? [];
  const customers = useCustomers().data ?? [];
  const save = useSaveTransaction(isEdit ? transaction : undefined);
  const focused = useRef(false);
  const [attachments, setAttachments] = useState<FormAttachment[]>(() =>
    attachmentsFromMedia(save.record?.media ?? []),
  );
  const [rejections, setRejections] = useState<Rejection[]>([]);
  const attachmentsRef = useRef(attachments);
  const baselineIds = save.record?.media.map((item) => item.id) ?? [];
  const form = useZodForm<TransactionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: isEdit
      ? editDefaults(transaction, locale)
      : createDefaults(initialGameId, toIsoDateTime(new Date())),
  });
  const { control, setValue, setFocus, setError, clearErrors, getValues, formState } = form;
  const { errors, dirtyFields, isSubmitting } = formState;
  const edited = Object.keys(dirtyFields).length > 0;
  const attachmentsDirty = attachmentsAreDirty(attachments, baselineIds);
  const [gameId, newCustomerName] = useWatch({ control, name: ["gameId", "newCustomerName"] });
  const inventory = useInventory({ gameId }, !isEdit && kind === "ASSET" && Boolean(gameId));
  const saleStock = useSaleStock({ form, kind, isEdit, paused: isSubmitting || save.isCreated });

  useEffect(() => {
    if (previousLocale.current === locale) {
      return;
    }

    const parsed = parseMoneyInput(getValues("total"), previousLocale.current);

    previousLocale.current = locale;

    if (parsed) {
      setValue("total", money(parsed), { shouldValidate: formState.isSubmitted });
    }
  }, [locale, getValues, setValue, formState.isSubmitted, money]);

  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  useEffect(() => {
    onDirtyChange(edited || attachmentsDirty);

    return () => onDirtyChange(false);
  }, [edited, attachmentsDirty, onDirtyChange]);

  useEffect(() => () => revokePreviews(attachmentsRef.current), []);

  useEffect(() => {
    if (focused.current || gamesQuery.isPending) {
      return;
    }

    focused.current = true;

    const values = getValues();
    const first = (kind === "SERVICE" ? SERVICE_FOCUS_ORDER : FOCUS_ORDER).find((name) => !values[name]);

    if (first) {
      setFocus(first);
    }
  }, [gamesQuery.isPending, getValues, setFocus, kind]);

  const gameAccounts = accounts.filter((candidate) => candidate.gameId === gameId);
  const gameServers = servers.filter((candidate) => candidate.gameId === gameId);
  const gameAssets = assets.filter((candidate) => candidate.gameId === gameId);
  const creating = !save.record;
  const stockByAsset = new Map(inventory.data?.map((asset) => [asset.assetId, asset.quantity]));
  const optionStock =
    !isEdit && inventory.data && !inventory.isPlaceholderData
      ? new Map(
          gameAssets.map(({ id }) => {
            const value = formatQuantity(stockByAsset.get(id) ?? 0);

            return [id, { value, description: t("assetStock", { value }) }];
          }),
        )
      : undefined;
  const gameCategories = categories.filter((category) => category.gameId === gameId);
  const gameServices = services.filter((candidate) => candidate.gameId === gameId);
  const gameServiceCategories = serviceCategories.filter((category) => category.gameId === gameId);

  function changeGame(next: string, onChange: (value: string) => void) {
    onChange(next);
    saleStock.resetLocation();
    setValue("assetId", "", { shouldDirty: true });
    setValue("newAssetName", "");
    setValue("newAssetCategoryId", "");
    setValue("serviceId", "", { shouldDirty: true });
    setValue("newServiceName", "");
    setValue("newServiceCategoryId", "");
    clearErrors(["assetId", "newAssetCategoryId", "serviceId", "newServiceCategoryId", "accountId", "serverId"]);
  }

  function changeKind(next: RecordKind) {
    if (next === kind) {
      return;
    }

    if (next === "SERVICE") {
      saleStock.stashLocation();
    } else {
      saleStock.restoreLocation();
    }

    clearErrors();
    setKind(next);
  }

  async function submit(values: TransactionFormValues) {
    const add = attachments.flatMap((attachment) =>
      attachment.file && attachment.operationId ? [{ file: attachment.file, operationId: attachment.operationId }] : [],
    );
    const keepIds = new Set(
      attachments.flatMap((attachment) => (attachment.id && !attachment.file ? [attachment.id] : [])),
    );
    const remove = baselineIds.filter((id) => !keepIds.has(id));

    try {
      const result = await saveRecord(values, { add, remove });

      if (result.failedUploads.length > 0 || result.failedDeletes.length > 0) {
        const staged = new Map(attachments.flatMap((item) => (item.file ? [[item.file, item] as const] : [])));

        form.reset(result.transaction ? withSavedRecords(values, result.transaction) : values);
        setAttachments([
          ...attachmentsFromMedia(result.media),
          ...result.failedUploads.map(({ file, operationId }) => {
            const previous = staged.get(file);

            return {
              ...(previous ?? stagedAttachment(file, operationId)),
              failed: true,
            };
          }),
        ]);
        notifyError(
          result.failedUploads.length > 0 && result.failedDeletes.length > 0
            ? t("attachmentsNotUpdated")
            : result.failedDeletes.length > 0
              ? t("attachmentsNotRemoved")
              : t("attachmentsNotUploaded"),
        );

        return;
      }

      notifySuccess(creating ? t("created") : t("changesSaved"));
      onDone();
    } catch (error) {
      if (isDuplicateName(error) && hasField(error.details, "assetId")) {
        if (getValues("gameId") === values.gameId && getValues("newAssetName") === values.newAssetName) {
          setError("assetId", { type: "server", message: error.code }, { shouldFocus: true });
        }

        void assetsQuery.refetch();

        return;
      }

      if (isDuplicateName(error) && hasField(error.details, "serviceId")) {
        if (getValues("gameId") === values.gameId && getValues("newServiceName") === values.newServiceName) {
          setError("serviceId", { type: "server", message: error.code }, { shouldFocus: true });
        }

        void servicesQuery.refetch();

        return;
      }

      notifyError(error instanceof ApiRequestError ? error.message : t("saveFailed"));
    }
  }

  function saveRecord(values: TransactionFormValues, changes: AttachmentChanges) {
    const service = kind === "SERVICE";

    if (!save.record) {
      return save.create(service ? toServiceCreateInput(values, locale) : toAssetCreateInput(values, locale), changes);
    }

    if (save.isPartlySaved && !edited) {
      return save.syncAttachments(save.record, changes);
    }

    return save.update(
      save.record.id,
      service ? toServiceUpdateInput(values, locale) : toAssetUpdateInput(values, locale),
      changes,
    );
  }

  if (gamesQuery.data?.length === 0) {
    return (
      <FormDialogBody>
        <p className="text-sm text-muted-foreground">
          {t("noGames")}{" "}
          <Link
            to="/games"
            search={{ new: 1 }}
            onClick={onDone}
            className="text-foreground underline underline-offset-4"
          >
            {t("createFirstGame")}
          </Link>
        </p>
      </FormDialogBody>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <FormDialogBody>
        {creating && (
          <ToggleGroup
            type="single"
            variant="outline"
            value={kind}
            aria-label={t("recordKind")}
            className="w-full"
            onValueChange={(next) => next && changeKind(next as RecordKind)}
          >
            <ToggleGroupItem value="ASSET" className="flex-1">
              <Package />
              {t("kindAsset")}
            </ToggleGroupItem>
            <ToggleGroupItem value="SERVICE" className="flex-1">
              <HandCoins />
              {t("kindService")}
            </ToggleGroupItem>
          </ToggleGroup>
        )}
        {kind === "ASSET" && (
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <ToggleGroup
                type="single"
                variant="outline"
                value={field.value}
                aria-label={t("type")}
                className="w-full"
                onValueChange={(next) => next && field.onChange(next)}
              >
                <ToggleGroupItem value="BUY" className={typeToggleClass("BUY")}>
                  <ArrowDownLeft />
                  {t("buy")}
                </ToggleGroupItem>
                <ToggleGroupItem value="SELL" className={typeToggleClass("SELL")}>
                  <ArrowUpRight />
                  {t("sell")}
                </ToggleGroupItem>
              </ToggleGroup>
            )}
          />
        )}
        <Field label={t("game")} htmlFor="tx-game" error={errors.gameId?.message}>
          <Controller
            control={control}
            name="gameId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={(next) => changeGame(next, field.onChange)}>
                <FieldControl>
                  <SelectTrigger id="tx-game" ref={field.ref} aria-label={t("game")} className="w-full">
                    <SelectValue placeholder={t("chooseGame")} />
                  </SelectTrigger>
                </FieldControl>
                <SelectContent>
                  {games.map((game) => (
                    <SelectItem key={game.id} value={game.id}>
                      {game.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        {kind === "SERVICE" ? (
          <ServiceFields
            form={form}
            errors={errors}
            services={gameServices}
            serviceCategories={gameServiceCategories}
            hasGame={Boolean(gameId)}
            allowCreate={creating}
          />
        ) : (
          <AssetFields
            form={form}
            errors={errors}
            assets={gameAssets}
            categories={gameCategories}
            optionStock={optionStock}
            saleStock={saleStock.status}
            hasGame={Boolean(gameId)}
            allowCreate={creating}
            onStockSelect={saleStock.selectStock}
          />
        )}
        <LocationFields
          form={form}
          errors={errors}
          accounts={gameAccounts}
          servers={gameServers}
          hasGame={Boolean(gameId)}
          onChange={saleStock.changeLocation}
        />
        <Field label={t("customer")} htmlFor="tx-customer">
          <Controller
            control={control}
            name="customerId"
            render={({ field }) => (
              <FieldControl>
                <CreatableCombobox
                  id="tx-customer"
                  label={t("customer")}
                  placeholder={t("optional")}
                  searchPlaceholder={t("searchCustomer")}
                  createLabel={(name) => t("createNamed", { name })}
                  newLabel={(name) => t("newNamed", { name })}
                  emptyText={t("noResults")}
                  value={field.value}
                  pendingName={newCustomerName}
                  options={customers}
                  allowCreate={creating}
                  emptyOption={t("noCustomer")}
                  triggerRef={field.ref}
                  onSelect={(id) => {
                    field.onChange(id);
                    setValue("newCustomerName", "", { shouldDirty: true });
                  }}
                  onCreate={(name) => {
                    field.onChange("");
                    setValue("newCustomerName", name, { shouldDirty: true });
                  }}
                />
              </FieldControl>
            )}
          />
        </Field>
        <Field label={t("note")} htmlFor="tx-note" error={errors.description?.message}>
          <FieldControl>
            <Input id="tx-note" autoComplete="off" placeholder={t("optional")} {...form.register("description")} />
          </FieldControl>
        </Field>
        <TransactionAttachments
          attachments={attachments}
          rejections={rejections}
          onChange={setAttachments}
          onReject={setRejections}
        />
      </FormDialogBody>
      <FormDialogFooter submitting={isSubmitting} submitLabel={isEdit ? t("saveChanges") : t("create")} />
    </form>
  );
}

function hasField(details: unknown, field: string): boolean {
  return typeof details === "object" && details !== null && "field" in details && details.field === field;
}

function typeToggleClass(value: TransactionType) {
  const selected =
    value === "BUY"
      ? "data-[state=on]:border-profit/30 data-[state=on]:bg-profit/15 data-[state=on]:text-profit data-[state=on]:hover:bg-profit/20 data-[state=on]:hover:text-profit"
      : "data-[state=on]:border-loss/30 data-[state=on]:bg-loss/15 data-[state=on]:text-loss data-[state=on]:hover:bg-loss/20 data-[state=on]:hover:text-loss";

  return cn("flex-1 text-muted-foreground hover:bg-accent hover:text-muted-foreground", selected);
}
