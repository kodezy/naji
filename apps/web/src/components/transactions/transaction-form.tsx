import { zodResolver } from "@hookform/resolvers/zod";
import type { Suggestion, TransactionDto, TransactionType } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, Check, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { CreatableCombobox } from "@/components/transactions/creatable-combobox";
import { InsufficientBalanceAlert } from "@/components/transactions/insufficient-balance-alert";
import {
  buildFormSchema,
  createDefaults,
  editDefaults,
  type TransactionFormValues,
  toCreateInput,
  toUpdateInput,
} from "@/components/transactions/transaction-values";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Quantity } from "@/components/values/quantity";
import { useAccounts, useAssets, useCategories, useCustomers, useGames, useWorlds } from "@/hooks/use-catalog";
import { useCreateTransaction } from "@/hooks/use-create-transaction";
import { useStockBalance } from "@/hooks/use-stock-balance";
import { useUpdateTransaction } from "@/hooks/use-update-transaction";
import { ApiRequestError } from "@/shared/api/client";
import { toIsoDate } from "@/shared/format/date";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { randomUuid } from "@/shared/id/random-uuid";

type TransactionFormProps = {
  mode: "create" | "edit";
  transaction?: TransactionDto;
  suggestion?: Suggestion;
  onDirtyChange: (dirty: boolean) => void;
  onCancel: () => void;
  onDone: () => void;
};

type BalanceFailure = { details: unknown };

const FOCUS_ORDER = ["gameId", "accountId", "worldId", "assetId", "quantity", "total"] as const;

export function TransactionForm({
  mode,
  transaction,
  suggestion,
  onDirtyChange,
  onCancel,
  onDone,
}: TransactionFormProps) {
  const isEdit = mode === "edit" && transaction !== undefined;
  const gamesQuery = useGames();
  const games = gamesQuery.data ?? [];
  const accounts = useAccounts().data ?? [];
  const worlds = useWorlds().data ?? [];
  const assets = useAssets().data ?? [];
  const categories = useCategories().data ?? [];
  const customers = useCustomers().data ?? [];
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const idempotencyKey = useRef(randomUuid());
  const focused = useRef(false);
  const [balanceFailure, setBalanceFailure] = useState<BalanceFailure>();
  const [needsWorld, setNeedsWorld] = useState(true);
  const schema = useMemo(() => buildFormSchema({ needsWorld }), [needsWorld]);
  const form = useZodForm<TransactionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: isEdit ? editDefaults(transaction) : createDefaults(suggestion, toIsoDate(new Date())),
  });
  const { control, setValue, setFocus, getValues, formState } = form;
  const { errors, isDirty, isSubmitting } = formState;
  const [type, gameId, accountId, worldId, assetId, newAssetName, newCustomerName] = useWatch({
    control,
    name: ["type", "gameId", "accountId", "worldId", "assetId", "newAssetName", "newCustomerName"],
  });
  const asset = assets.find((candidate) => candidate.id === assetId);
  const isCurrency = asset?.isCurrency ?? false;
  const showWorld = !isCurrency;
  const balance = useStockBalance({
    accountId: type === "SELL" ? accountId : undefined,
    assetId: type === "SELL" ? assetId : undefined,
    worldId: isCurrency ? undefined : worldId,
  });
  const canReadBalance = type === "SELL" && Boolean(accountId && assetId && (isCurrency || worldId));

  useEffect(() => {
    setNeedsWorld(!isCurrency);
  }, [isCurrency]);

  useEffect(() => {
    onDirtyChange(isDirty);

    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (focused.current) {
      return;
    }

    focused.current = true;

    const values = getValues();
    const first = FOCUS_ORDER.find((name) => !values[name] && (name !== "worldId" || showWorld));

    if (first) {
      setFocus(first);
    }
  }, [getValues, setFocus, showWorld]);

  const gameAccounts = accounts.filter((candidate) => candidate.gameId === gameId);
  const gameWorlds = worlds.filter((candidate) => candidate.gameId === gameId);
  const gameAssets = assets.filter((candidate) => candidate.gameId === gameId);

  useEffect(() => {
    if (isEdit) {
      return;
    }

    const [onlyGame] = games;
    const [onlyAccount] = gameAccounts;
    const [onlyWorld] = gameWorlds;

    if (!gameId && onlyGame && games.length === 1) {
      setValue("gameId", onlyGame.id);
    }

    if (gameId && !accountId && onlyAccount && gameAccounts.length === 1) {
      setValue("accountId", onlyAccount.id);
    }

    if (gameId && showWorld && !worldId && onlyWorld && gameWorlds.length === 1) {
      setValue("worldId", onlyWorld.id);
    }
  }, [isEdit, gameId, accountId, worldId, showWorld, games, gameAccounts, gameWorlds, setValue]);

  function changeGame(next: string, onChange: (value: string) => void) {
    onChange(next);
    setValue("accountId", "", { shouldDirty: true });
    setValue("worldId", "", { shouldDirty: true });
    setValue("assetId", "", { shouldDirty: true });
    setValue("newAssetName", "");
    setValue("newAssetCategoryId", "");
  }

  function changeAsset(id: string) {
    setValue("assetId", id, { shouldDirty: true, shouldValidate: true });
    setValue("newAssetName", "");
    setValue("newAssetCategoryId", "");

    if (assets.find((candidate) => candidate.id === id)?.isCurrency) {
      setValue("worldId", "", { shouldDirty: true });
    }
  }

  function createAsset(name: string) {
    setValue("assetId", "", { shouldDirty: true });
    setValue("newAssetName", name, { shouldDirty: true, shouldValidate: true });
  }

  function changeType(next: TransactionType, onChange: (value: TransactionType) => void) {
    onChange(next);

    if (next === "SELL" && newAssetName) {
      setValue("newAssetName", "");
      setValue("newAssetCategoryId", "");
    }
  }

  async function submit(values: TransactionFormValues) {
    setBalanceFailure(undefined);

    try {
      if (isEdit) {
        await update.mutateAsync({ id: transaction.id, input: toUpdateInput(values, isCurrency) });
      } else {
        await create.mutateAsync({ input: toCreateInput(values, isCurrency), key: idempotencyKey.current });
      }

      toast.success(isEdit ? "Transaction updated" : "Transaction saved");
      onDone();
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === "INSUFFICIENT_BALANCE") {
        setBalanceFailure({ details: error.details });

        return;
      }

      const message =
        error instanceof ApiRequestError ? error.message : "Could not reach the server. Try saving again.";

      form.setError("root", { message });
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <ToggleGroup
              type="single"
              variant="outline"
              value={field.value}
              aria-label="Type"
              className="w-full"
              onValueChange={(next) => next && changeType(next as TransactionType, field.onChange)}
            >
              <ToggleGroupItem value="BUY" className="flex-1">
                <ArrowDownLeft />
                Buy
              </ToggleGroupItem>
              <ToggleGroupItem value="SELL" className="flex-1">
                <ArrowUpRight />
                Sell
              </ToggleGroupItem>
            </ToggleGroup>
          )}
        />
        {gamesQuery.isSuccess && games.length === 0 && (
          <p className="text-sm text-muted-foreground">
            You have no games yet.{" "}
            <Link to="/games" onClick={onDone} className="text-foreground underline underline-offset-4">
              Create your first game
            </Link>
          </p>
        )}
        <Field label="Game" htmlFor="tx-game" error={errors.gameId?.message}>
          <Controller
            control={control}
            name="gameId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={(next) => changeGame(next, field.onChange)}>
                <SelectTrigger id="tx-game" ref={field.ref} aria-label="Game" className="w-full">
                  <SelectValue placeholder="Choose a game" />
                </SelectTrigger>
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
        <Field label="Account" htmlFor="tx-account" error={errors.accountId?.message}>
          <Controller
            control={control}
            name="accountId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={!gameId}>
                <SelectTrigger id="tx-account" ref={field.ref} aria-label="Account" className="w-full">
                  <SelectValue placeholder="Choose an account" />
                </SelectTrigger>
                <SelectContent>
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
        {showWorld && (
          <Field label="World" htmlFor="tx-world" error={errors.worldId?.message}>
            <Controller
              control={control}
              name="worldId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange} disabled={!gameId}>
                  <SelectTrigger id="tx-world" ref={field.ref} aria-label="World" className="w-full">
                    <SelectValue placeholder="Choose a world" />
                  </SelectTrigger>
                  <SelectContent>
                    {gameWorlds.map((world) => (
                      <SelectItem key={world.id} value={world.id}>
                        {world.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        )}
        <Field label="Asset" htmlFor="tx-asset" error={errors.assetId?.message}>
          <Controller
            control={control}
            name="assetId"
            render={({ field }) => (
              <CreatableCombobox
                id="tx-asset"
                label="Asset"
                placeholder="Search or create an asset"
                value={field.value}
                pendingName={newAssetName}
                options={gameAssets}
                allowCreate={!isEdit && type === "BUY"}
                disabled={!gameId}
                invalid={Boolean(errors.assetId)}
                triggerRef={field.ref}
                onSelect={changeAsset}
                onCreate={createAsset}
              />
            )}
          />
          {canReadBalance && (
            <p className="text-sm text-muted-foreground">
              Available: {balance.data ? <Quantity value={balance.data.quantity} /> : "…"}
            </p>
          )}
        </Field>
        {newAssetName && (
          <Field label="Category" htmlFor="tx-category" error={errors.newAssetCategoryId?.message}>
            <Controller
              control={control}
              name="newAssetCategoryId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="tx-category" ref={field.ref} aria-label="Category" className="w-full">
                    <SelectValue placeholder="Choose a category" />
                  </SelectTrigger>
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
          <Field label="Quantity" htmlFor="tx-quantity" error={errors.quantity?.message}>
            <Input
              id="tx-quantity"
              inputMode="numeric"
              autoComplete="off"
              placeholder="1"
              {...form.register("quantity")}
            />
          </Field>
          <Field label="Total (R$)" htmlFor="tx-total" error={errors.total?.message}>
            <Input
              id="tx-total"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              {...form.register("total")}
            />
          </Field>
        </div>
        <Field label="Date" htmlFor="tx-date" error={errors.occurredOn?.message}>
          <Input id="tx-date" type="date" {...form.register("occurredOn")} />
        </Field>
        <Field label="Customer" htmlFor="tx-customer">
          <Controller
            control={control}
            name="customerId"
            render={({ field }) => (
              <CreatableCombobox
                id="tx-customer"
                label="Customer"
                placeholder="Optional"
                value={field.value}
                pendingName={newCustomerName}
                options={customers}
                allowCreate={!isEdit}
                emptyOption="No customer"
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
            )}
          />
        </Field>
        <Field label="Note" htmlFor="tx-note" error={errors.description?.message}>
          <Input id="tx-note" autoComplete="off" placeholder="Optional" {...form.register("description")} />
        </Field>
        {balanceFailure && (
          <InsufficientBalanceAlert
            details={balanceFailure.details}
            assetName={asset?.name ?? newAssetName}
            onNavigate={onDone}
          />
        )}
        {errors.root?.message && (
          <p role="alert" className="text-sm text-destructive">
            {errors.root.message}
          </p>
        )}
      </div>
      <SheetFooter className="sticky bottom-0 bg-card">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="animate-spin" /> : <Check />}
          {isEdit ? "Save changes" : "Save transaction"}
        </Button>
      </SheetFooter>
    </form>
  );
}

type FieldProps = { label: string; htmlFor: string; error?: string; children: React.ReactNode };

function Field({ label, htmlFor, error, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
