import {
  type InventoryStock,
  isoDateTimeSchema,
  type RecordKind,
  type TransactionDto,
  type TransactionMediaDto,
  type TransactionType,
} from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, HandCoins, Package, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import {
  attachmentsAreDirty,
  attachmentsFromMedia,
  type FormAttachment,
  type Rejection,
  revokePreviews,
  stagedAttachment,
} from "@/components/transactions/attachments";
import { CreatableCombobox } from "@/components/transactions/creatable-combobox";
import { ServiceFields } from "@/components/transactions/service-fields";
import { TransactionAttachments } from "@/components/transactions/transaction-attachments";
import {
  buildFormSchema,
  createDefaults,
  editDefaults,
  parseQuantityInput,
  type TransactionFormValues,
  toCreateInput,
  toServiceCreateInput,
  toServiceUpdateInput,
  toUpdateInput,
} from "@/components/transactions/transaction-values";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { StagedUpload } from "@/hooks/transaction-media";
import {
  useAccounts,
  useAssets,
  useCategories,
  useCustomers,
  useGames,
  useServers,
  useServices,
  useServiceTypes,
} from "@/hooks/use-catalog";
import { useCreateTransaction } from "@/hooks/use-create-transaction";
import { useInventory } from "@/hooks/use-inventory";
import { useInventoryBalance } from "@/hooks/use-inventory-balance";
import { useSyncAttachments } from "@/hooks/use-sync-attachments";
import { useUpdateTransaction } from "@/hooks/use-update-transaction";
import { ApiRequestError } from "@/shared/api/client";
import { isDuplicateName } from "@/shared/api/describe-error";
import { cn } from "@/shared/cn";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { toIsoDateTime } from "@/shared/format/date";
import { parseMoneyInput } from "@/shared/format/money";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";
import { useFormat } from "@/shared/i18n/use-format";
import { randomUuid } from "@/shared/id/random-uuid";

type TransactionFormProps = {
  mode: "create" | "edit";
  transaction?: TransactionDto;
  initialKind?: RecordKind;
  initialGameId?: string;
  onDirtyChange: (dirty: boolean) => void;
  onDone: () => void;
};

const FOCUS_ORDER = ["gameId", "assetId", "total"] as const;
const SERVICE_FOCUS_ORDER = ["gameId", "serviceId", "price"] as const;
const NONE = "__none__";

export function TransactionForm({
  mode,
  transaction,
  initialKind = "ASSET",
  initialGameId = "",
  onDirtyChange,
  onDone,
}: TransactionFormProps) {
  const { t } = useTranslation("transactions");
  const { locale, maskMoney, money, quantity: formatQuantity } = useFormat();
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
  const serviceTypes = useServiceTypes().data ?? [];
  const customers = useCustomers().data ?? [];
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const syncAttachments = useSyncAttachments();
  const idempotencyKey = useRef(randomUuid());
  const focused = useRef(false);
  const pastePending = useRef(false);
  const autoLocation = useRef<{ accountId: string; serverId: string }>(undefined);
  const stashedLocation = useRef<{ accountId: string; serverId: string }>(undefined);
  const stashedNewAsset = useRef<{ name: string; categoryId: string }>(undefined);
  const stockLocationSelected = useRef(false);
  const filledStockForAsset = useRef<string | undefined>(undefined);
  const [attachments, setAttachments] = useState<FormAttachment[]>(() =>
    attachmentsFromMedia(transaction?.media ?? []),
  );
  const [rejections, setRejections] = useState<Rejection[]>([]);
  const attachmentsRef = useRef(attachments);
  const committed = useRef<{ id: string; media: TransactionMediaDto[] }>(undefined);
  const savedMedia = committed.current?.media ?? transaction?.media ?? [];
  const baselineIds = savedMedia.map((item) => item.id);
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
  const [type, gameId, accountId, serverId, assetId, newAssetName, newCustomerName, occurredOn, quantity] = useWatch({
    control,
    name: [
      "type",
      "gameId",
      "accountId",
      "serverId",
      "assetId",
      "newAssetName",
      "newCustomerName",
      "occurredOn",
      "quantity",
    ],
  });
  const selling = kind === "ASSET" && type === "SELL";
  const isNewSale = !isEdit && selling;
  const inventory = useInventory({ gameId }, !isEdit && kind === "ASSET" && Boolean(gameId));
  const saleDate = isNewSale ? isoDateTimeSchema.safeParse(occurredOn).data : undefined;
  const balance = useInventoryBalance({
    accountId: selling ? accountId || undefined : undefined,
    assetId: isNewSale ? assetId || undefined : undefined,
    occurredOn: saleDate,
    serverId: selling ? serverId || undefined : undefined,
  });
  const available = balance.data?.quantityAtDate;
  const saleQuantity = parseQuantityInput(quantity, locale);
  const excess = available !== undefined && saleQuantity !== null ? saleQuantity - available : 0;

  useEffect(() => {
    if (isEdit || !selling) {
      filledStockForAsset.current = selling ? filledStockForAsset.current : undefined;

      return;
    }

    if (stockLocationSelected.current) {
      return;
    }

    const stock = soleStock(balance.data?.quantity, balance.data?.stocks);

    if (!stock || (available ?? 0) > 0 || !assetId || filledStockForAsset.current === assetId) {
      return;
    }

    filledStockForAsset.current = assetId;
    autoLocation.current = { accountId: stock.accountId ?? "", serverId: stock.serverId ?? "" };
    setValue("accountId", stock.accountId ?? "", { shouldDirty: false });
    setValue("serverId", stock.serverId ?? "", { shouldDirty: false });
  }, [isEdit, selling, assetId, balance.data, available, setValue]);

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

    const values = { ...getValues(), assetId };
    const first = (kind === "SERVICE" ? SERVICE_FOCUS_ORDER : FOCUS_ORDER).find((name) => !values[name]);

    if (first) {
      setFocus(first);
    }
  }, [gamesQuery.isPending, getValues, setFocus, assetId, kind]);

  const gameAccounts = accounts.filter((candidate) => candidate.gameId === gameId);
  const gameServers = servers.filter((candidate) => candidate.gameId === gameId);
  const gameAssets = assets.filter((candidate) => candidate.gameId === gameId);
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
  const gameServiceTypes = serviceTypes.filter((type) => type.gameId === gameId);

  function changeGame(next: string, onChange: (value: string) => void) {
    stockLocationSelected.current = false;
    onChange(next);
    setValue("accountId", "", { shouldDirty: true });
    setValue("serverId", "", { shouldDirty: true });
    setValue("assetId", "", { shouldDirty: true });
    setValue("newAssetName", "");
    setValue("newAssetCategoryId", "");
    setValue("serviceId", "", { shouldDirty: true });
    setValue("newServiceName", "");
    setValue("newServiceTypeId", "");
    autoLocation.current = undefined;
    stashedLocation.current = undefined;
    stashedNewAsset.current = undefined;
    clearErrors(["assetId", "newAssetCategoryId", "serviceId", "newServiceTypeId", "accountId", "serverId"]);
  }

  function changeLocation(next: string, onChange: (value: string) => void) {
    stockLocationSelected.current = true;
    autoLocation.current = undefined;
    stashedLocation.current = undefined;
    onChange(next);
  }

  function changeKind(next: RecordKind) {
    if (next === kind) {
      return;
    }

    if (next === "SERVICE" && autoLocation.current) {
      const { accountId: autoAccount, serverId: autoServer } = autoLocation.current;
      const untouched = getValues("accountId") === autoAccount && getValues("serverId") === autoServer;

      if (untouched) {
        stashedLocation.current = autoLocation.current;
        setValue("accountId", "", { shouldDirty: false });
        setValue("serverId", "", { shouldDirty: false });
      }
    }

    if (next === "ASSET" && stashedLocation.current) {
      if (!getValues("accountId") && !getValues("serverId")) {
        setValue("accountId", stashedLocation.current.accountId, { shouldDirty: false });
        setValue("serverId", stashedLocation.current.serverId, { shouldDirty: false });
      }

      stashedLocation.current = undefined;
    }

    clearErrors();
    setKind(next);
  }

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

  function changeType(next: TransactionType, onChange: (value: TransactionType) => void) {
    onChange(next);

    if (next === "SELL" && newAssetName) {
      stashedNewAsset.current = { name: newAssetName, categoryId: getValues("newAssetCategoryId") };
      setValue("newAssetName", "");
      setValue("newAssetCategoryId", "");
      clearErrors(["assetId", "newAssetCategoryId"]);
    }

    if (next === "BUY" && stashedNewAsset.current) {
      if (!getValues("assetId") && !getValues("newAssetName")) {
        setValue("newAssetName", stashedNewAsset.current.name, { shouldDirty: true });
        setValue("newAssetCategoryId", stashedNewAsset.current.categoryId, { shouldDirty: true });
      }

      stashedNewAsset.current = undefined;
    }
  }

  function changeTotal(value: string, inputType: string, onChange: (next: string) => void) {
    const pasted = pastePending.current || inputType === "insertFromPaste" || inputType === "insertFromDrop";

    pastePending.current = false;
    onChange(maskMoney(value, pasted ? "paste" : "type"));
  }

  async function submit(values: TransactionFormValues) {
    const add = attachments.flatMap((attachment) =>
      attachment.file && attachment.operationId ? [{ file: attachment.file, operationId: attachment.operationId }] : [],
    );
    const keepIds = new Set(
      attachments.flatMap((attachment) => (attachment.id && !attachment.file ? [attachment.id] : [])),
    );
    const remove = baselineIds.filter((id) => !keepIds.has(id));
    const recordId = committed.current?.id ?? (isEdit ? transaction.id : undefined);

    try {
      const service = kind === "SERVICE";
      const result = !recordId
        ? await create.mutateAsync({
            input: service ? toServiceCreateInput(values, locale) : toCreateInput(values, locale),
            key: idempotencyKey.current,
            add,
          })
        : edited || !committed.current
          ? await update.mutateAsync({
              id: recordId,
              input: service ? toServiceUpdateInput(values, locale) : toUpdateInput(values, locale),
              add,
              remove,
            })
          : await retryAttachments(recordId, add, remove);

      if (result.failedUploads.length > 0 || result.failedDeletes.length > 0) {
        const staged = new Map(attachments.flatMap((item) => (item.file ? [[item.file, item] as const] : [])));

        committed.current = { id: result.transaction.id, media: result.transaction.media };
        form.reset(values);
        setAttachments([
          ...attachmentsFromMedia(result.transaction.media),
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

      notifySuccess(isEdit || committed.current ? t("changesSaved") : t("created"));
      onDone();
    } catch (error) {
      if (isDuplicateName(error) && isAssetField(error.details)) {
        if (getValues("gameId") === values.gameId && getValues("newAssetName") === values.newAssetName) {
          setError("assetId", { type: "server", message: error.code }, { shouldFocus: true });
        }

        void assetsQuery.refetch();

        return;
      }

      if (isDuplicateName(error) && isServiceField(error.details)) {
        if (getValues("gameId") === values.gameId && getValues("newServiceName") === values.newServiceName) {
          setError("serviceId", { type: "server", message: error.code }, { shouldFocus: true });
        }

        void servicesQuery.refetch();

        return;
      }

      notifyError(error instanceof ApiRequestError ? error.message : t("saveFailed"));
    }
  }

  async function retryAttachments(id: string, add: StagedUpload[], remove: string[]) {
    const media = committed.current?.media ?? [];
    const synced = await syncAttachments.mutateAsync({ id, media, add, remove });

    return { transaction: { id, media: synced.media }, ...synced };
  }

  if (gamesQuery.isSuccess && games.length === 0) {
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
        {!isEdit && !committed.current && (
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
                onValueChange={(next) => next && changeType(next as TransactionType, field.onChange)}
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
            serviceTypes={gameServiceTypes}
            hasGame={Boolean(gameId)}
            allowCreate={!isEdit}
            maskPrice={changeTotal}
            onPricePaste={() => {
              pastePending.current = true;
            }}
          />
        ) : (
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
                      options={gameAssets}
                      optionStock={optionStock}
                      allowCreate={!isEdit && type === "BUY"}
                      disabled={!gameId}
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
                        {gameCategories.map((category) => (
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
                {isNewSale && (balance.isLoading || available !== undefined) && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <span role="status">
                      {balance.isLoading && t("checkingStock")}
                      {available !== undefined &&
                        t("availableStock", { count: available, value: formatQuantity(available) })}
                    </span>
                    {excess > 0 && (
                      <SaleStockWarning
                        label={t("stockWarning")}
                        message={t("stockExceeded", { count: excess, value: formatQuantity(excess) })}
                      />
                    )}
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
                        onPaste={() => {
                          pastePending.current = true;
                        }}
                        onChange={(event) =>
                          changeTotal(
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
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("account")} htmlFor="tx-account" error={errors.accountId?.message}>
            <Controller
              control={control}
              name="accountId"
              render={({ field }) => (
                <Select
                  value={field.value || NONE}
                  onValueChange={(next) => changeLocation(next === NONE ? "" : next, field.onChange)}
                  disabled={!gameId}
                >
                  <FieldControl>
                    <SelectTrigger id="tx-account" ref={field.ref} aria-label={t("account")} className="w-full">
                      <SelectValue placeholder={t("noAccount")} />
                    </SelectTrigger>
                  </FieldControl>
                  <SelectContent>
                    <SelectItem value={NONE}>{t("noAccount")}</SelectItem>
                    {gameAccounts.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field label={t("server")} htmlFor="tx-server" error={errors.serverId?.message}>
            <Controller
              control={control}
              name="serverId"
              render={({ field }) => (
                <Select
                  value={field.value || NONE}
                  onValueChange={(next) => changeLocation(next === NONE ? "" : next, field.onChange)}
                  disabled={!gameId}
                >
                  <FieldControl>
                    <SelectTrigger id="tx-server" ref={field.ref} aria-label={t("server")} className="w-full">
                      <SelectValue placeholder={t("noServer")} />
                    </SelectTrigger>
                  </FieldControl>
                  <SelectContent>
                    <SelectItem value={NONE}>{t("noServer")}</SelectItem>
                    {gameServers.map((server) => (
                      <SelectItem key={server.id} value={server.id}>
                        {server.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        </div>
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
                  allowCreate={!isEdit}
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

function isAssetField(details: unknown): boolean {
  return hasField(details, "assetId");
}

function isServiceField(details: unknown): boolean {
  return hasField(details, "serviceId");
}

function hasField(details: unknown, field: string): boolean {
  return typeof details === "object" && details !== null && "field" in details && details.field === field;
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

function soleStock(quantity: number | undefined, stocks: InventoryStock[] | undefined) {
  if (quantity !== 0 || stocks?.length !== 1) {
    return undefined;
  }

  return stocks[0];
}

function typeToggleClass(value: TransactionType) {
  const selected =
    value === "BUY"
      ? "data-[state=on]:border-profit/30 data-[state=on]:bg-profit/15 data-[state=on]:text-profit data-[state=on]:hover:bg-profit/20 data-[state=on]:hover:text-profit"
      : "data-[state=on]:border-loss/30 data-[state=on]:bg-loss/15 data-[state=on]:text-loss data-[state=on]:hover:bg-loss/20 data-[state=on]:hover:text-loss";

  return cn("flex-1 text-muted-foreground hover:bg-accent hover:text-muted-foreground", selected);
}
