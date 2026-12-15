import type { StockHolding, TransactionDto, TransactionType } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { CreatableCombobox } from "@/components/transactions/creatable-combobox";
import {
  type FormPhoto,
  formPhotosFromMedia,
  photosAreDirty,
  revokePhotoUrls,
  TransactionPhotos,
} from "@/components/transactions/transaction-photos";
import {
  buildFormSchema,
  createDefaults,
  editDefaults,
  type TransactionFormValues,
  toCreateInput,
  toUpdateInput,
} from "@/components/transactions/transaction-values";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAccounts, useAssets, useCategories, useCustomers, useGames, useServers } from "@/hooks/use-catalog";
import { useCreateTransaction } from "@/hooks/use-create-transaction";
import { useStockBalance } from "@/hooks/use-stock-balance";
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
  initialGameId?: string;
  onDirtyChange: (dirty: boolean) => void;
  onDone: () => void;
};

const FOCUS_ORDER = ["gameId", "assetId", "total"] as const;
const NONE = "__none__";

export function TransactionForm({
  mode,
  transaction,
  initialGameId = "",
  onDirtyChange,
  onDone,
}: TransactionFormProps) {
  const { t } = useTranslation("transactions");
  const { locale, maskMoney, money } = useFormat();
  const previousLocale = useRef(locale);
  const schema = useMemo(() => buildFormSchema(locale), [locale]);
  const isEdit = mode === "edit" && transaction !== undefined;
  const gamesQuery = useGames();
  const games = gamesQuery.data ?? [];
  const accounts = useAccounts().data ?? [];
  const servers = useServers().data ?? [];
  const assetsQuery = useAssets();
  const assets = assetsQuery.data ?? [];
  const categories = useCategories().data ?? [];
  const customers = useCustomers().data ?? [];
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const idempotencyKey = useRef(randomUuid());
  const focused = useRef(false);
  const pastePending = useRef(false);
  const filledHoldingForAsset = useRef<string | undefined>(undefined);
  const [photos, setPhotos] = useState<FormPhoto[]>(() => formPhotosFromMedia(transaction?.media ?? []));
  const [photoError, setPhotoError] = useState<string>();
  const photosRef = useRef(photos);
  const baselineIds = transaction?.media.map((item) => item.id) ?? [];
  const form = useZodForm<TransactionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: isEdit
      ? editDefaults(transaction, locale)
      : createDefaults(initialGameId, toIsoDateTime(new Date())),
  });
  const { control, setValue, setFocus, setError, clearErrors, getValues, formState } = form;
  const { errors, dirtyFields, isSubmitting } = formState;
  const edited = Object.keys(dirtyFields).length > 0;
  const photosDirty = photosAreDirty(photos, baselineIds);
  const [type, gameId, accountId, serverId, assetId, newAssetName, newCustomerName] = useWatch({
    control,
    name: ["type", "gameId", "accountId", "serverId", "assetId", "newAssetName", "newCustomerName"],
  });
  const balance = useStockBalance({
    accountId: type === "SELL" ? accountId || undefined : undefined,
    assetId: type === "SELL" ? assetId || undefined : undefined,
    serverId: type === "SELL" ? serverId || undefined : undefined,
  });

  useEffect(() => {
    if (isEdit || type !== "SELL") {
      filledHoldingForAsset.current = undefined;

      return;
    }

    const holding = soleHolding(balance.data?.quantity, balance.data?.holdings);

    if (!holding || !assetId || filledHoldingForAsset.current === assetId) {
      return;
    }

    filledHoldingForAsset.current = assetId;
    setValue("accountId", holding.accountId ?? "", { shouldDirty: false });
    setValue("serverId", holding.serverId ?? "", { shouldDirty: false });
  }, [isEdit, type, assetId, balance.data, setValue]);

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
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    onDirtyChange(edited || photosDirty);

    return () => onDirtyChange(false);
  }, [edited, photosDirty, onDirtyChange]);

  useEffect(() => () => revokePhotoUrls(photosRef.current), []);

  useEffect(() => {
    if (focused.current || gamesQuery.isPending) {
      return;
    }

    focused.current = true;

    const values = { ...getValues(), assetId };
    const first = FOCUS_ORDER.find((name) => !values[name]);

    if (first) {
      setFocus(first);
    }
  }, [gamesQuery.isPending, getValues, setFocus, assetId]);

  const gameAccounts = accounts.filter((candidate) => candidate.gameId === gameId);
  const gameServers = servers.filter((candidate) => candidate.gameId === gameId);
  const gameAssets = assets.filter((candidate) => candidate.gameId === gameId);
  const gameCategories = categories.filter((category) => category.gameId === gameId);

  function changeGame(next: string, onChange: (value: string) => void) {
    onChange(next);
    setValue("accountId", "", { shouldDirty: true });
    setValue("serverId", "", { shouldDirty: true });
    setValue("assetId", "", { shouldDirty: true });
    setValue("newAssetName", "");
    setValue("newAssetCategoryId", "");
    clearErrors(["assetId", "newAssetCategoryId"]);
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
      setValue("newAssetName", "");
      setValue("newAssetCategoryId", "");
      clearErrors(["assetId", "newAssetCategoryId"]);
    }
  }

  function changeTotal(value: string, inputType: string, onChange: (next: string) => void) {
    const pasted = pastePending.current || inputType === "insertFromPaste" || inputType === "insertFromDrop";

    pastePending.current = false;
    onChange(maskMoney(value, pasted ? "paste" : "type"));
  }

  async function submit(values: TransactionFormValues) {
    const add = photos.flatMap((photo) => (photo.file ? [photo.file] : []));
    const keepIds = new Set(photos.flatMap((photo) => (photo.id && !photo.file ? [photo.id] : [])));
    const remove = baselineIds.filter((id) => !keepIds.has(id));

    try {
      const result = isEdit
        ? await update.mutateAsync({ id: transaction.id, input: toUpdateInput(values, locale), add, remove })
        : await create.mutateAsync({ input: toCreateInput(values, locale), key: idempotencyKey.current, add });

      if (result.failedUploads.length > 0 || result.failedDeletes.length > 0) {
        const failedKeys = new Map(photos.filter((photo) => photo.file).map((photo) => [photo.file, photo]));

        setPhotos([
          ...formPhotosFromMedia(result.transaction.media),
          ...result.failedUploads.map((file) => {
            const previous = failedKeys.get(file);

            return {
              key: previous?.key ?? randomUuid(),
              url: previous?.url ?? URL.createObjectURL(file),
              failed: true,
              file,
            };
          }),
        ]);
        notifyError(
          result.failedUploads.length > 0 && result.failedDeletes.length > 0
            ? t("photosNotUpdated")
            : result.failedDeletes.length > 0
              ? t("photosNotRemoved")
              : t("photosNotUploaded"),
        );

        return;
      }

      notifySuccess(isEdit ? t("changesSaved") : t("created"));
      onDone();
    } catch (error) {
      if (isDuplicateName(error) && isAssetField(error.details)) {
        if (getValues("gameId") === values.gameId && getValues("newAssetName") === values.newAssetName) {
          setError("assetId", { type: "server", message: error.code }, { shouldFocus: true });
        }

        void assetsQuery.refetch();

        return;
      }

      notifyError(error instanceof ApiRequestError ? error.message : t("saveFailed"));
    }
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
        <Field label={t("date")} htmlFor="tx-date" error={errors.occurredOn?.message}>
          <Controller
            control={control}
            name="occurredOn"
            render={({ field }) => (
              <DatePicker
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
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("account")} htmlFor="tx-account" error={errors.accountId?.message}>
            <Controller
              control={control}
              name="accountId"
              render={({ field }) => (
                <Select
                  value={field.value || NONE}
                  onValueChange={(next) => field.onChange(next === NONE ? "" : next)}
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
                  onValueChange={(next) => field.onChange(next === NONE ? "" : next)}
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
        <TransactionPhotos photos={photos} error={photoError} onChange={setPhotos} onError={setPhotoError} />
      </FormDialogBody>
      <FormDialogFooter submitting={isSubmitting} submitLabel={isEdit ? t("saveChanges") : t("create")} />
    </form>
  );
}

function isAssetField(details: unknown): boolean {
  return typeof details === "object" && details !== null && "field" in details && details.field === "assetId";
}

function soleHolding(quantity: number | undefined, holdings: StockHolding[] | undefined) {
  if (quantity !== 0 || holdings?.length !== 1) {
    return undefined;
  }

  return holdings[0];
}

function typeToggleClass(value: TransactionType) {
  const selected =
    value === "BUY"
      ? "data-[state=on]:border-profit/30 data-[state=on]:bg-profit/15 data-[state=on]:text-profit data-[state=on]:hover:bg-profit/20 data-[state=on]:hover:text-profit"
      : "data-[state=on]:border-loss/30 data-[state=on]:bg-loss/15 data-[state=on]:text-loss data-[state=on]:hover:bg-loss/20 data-[state=on]:hover:text-loss";

  return cn("flex-1 text-muted-foreground hover:bg-accent hover:text-muted-foreground", selected);
}
