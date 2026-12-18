import type { ServiceTransactionDto } from "@naji/schemas";
import { useEffect, useMemo } from "react";
import { Controller, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { hourlyTotal } from "@/components/transactions/service-total";
import {
  buildFormSchema,
  editDefaults,
  type TransactionFormValues,
  toServiceUpdateInput,
} from "@/components/transactions/transaction-values";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { useUpdateTransaction } from "@/hooks/use-update-transaction";
import { ApiRequestError } from "@/shared/api/client";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { toIsoDateTime } from "@/shared/format/date";
import { parseHours } from "@/shared/format/hours";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";
import { useFormat } from "@/shared/i18n/use-format";

type CompleteServiceDialogProps = {
  transaction: ServiceTransactionDto | undefined;
  onClose: () => void;
};

export function CompleteServiceDialog({ transaction, onClose }: CompleteServiceDialogProps) {
  const { t } = useTranslation("transactions");

  return (
    <FormDialog
      open={transaction !== undefined}
      title={t("completeTitle")}
      description={transaction?.name ?? ""}
      onOpenChange={(open) => !open && onClose()}
    >
      {transaction && <CompleteServiceForm key={transaction.id} transaction={transaction} onDone={onClose} />}
    </FormDialog>
  );
}

type CompleteServiceFormProps = { transaction: ServiceTransactionDto; onDone: () => void };

function CompleteServiceForm({ transaction, onDone }: CompleteServiceFormProps) {
  const { t } = useTranslation("transactions");
  const { locale, money, hours: formatBooked } = useFormat();
  const update = useUpdateTransaction();
  const hourly = transaction.pricing === "HOURLY";
  const schema = useMemo(() => buildFormSchema(locale, "SERVICE"), [locale]);
  const form = useZodForm<TransactionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      ...editDefaults(transaction, locale),
      status: "COMPLETED",
      completedAt: toIsoDateTime(new Date()),
    },
  });
  const { control, setValue, setFocus, formState } = form;
  const { errors, isSubmitting } = formState;
  const workedHours = useWatch({ control, name: "hours" });
  const minutes = hourly ? parseHours(workedHours) : undefined;
  const total = !hourly
    ? transaction.price
    : minutes !== undefined && Number.isFinite(minutes) && minutes > 0
      ? hourlyTotal(transaction.price, minutes)
      : undefined;

  useEffect(() => {
    if (hourly) {
      setFocus("hours");
    }
  }, [hourly, setFocus]);

  async function submit(values: TransactionFormValues) {
    try {
      await update.mutateAsync({ id: transaction.id, input: toServiceUpdateInput(values, locale) });
      notifySuccess(t("serviceCompleted"));
      onDone();
    } catch (error) {
      notifyError(error instanceof ApiRequestError ? error.message : t("saveFailed"));
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <FormDialogBody>
        {hourly && transaction.billableMinutes !== null && (
          <Field label={t("hoursWorked")} htmlFor="complete-hours" error={errors.hours?.message}>
            <FieldControl>
              <Input
                id="complete-hours"
                inputMode="decimal"
                autoComplete="off"
                onFocus={(event) => event.target.select()}
                {...form.register("hours")}
              />
            </FieldControl>
            <p className="text-xs text-muted-foreground">
              {t("hoursBooked", { hours: formatBooked(transaction.billableMinutes) })}
            </p>
          </Field>
        )}
        <Field label={t("completedAt")} htmlFor="complete-at" error={errors.completedAt?.message}>
          <Controller
            control={control}
            name="completedAt"
            render={({ field }) => (
              <DateTimePicker
                id="complete-at"
                value={field.value}
                invalid={Boolean(errors.completedAt)}
                triggerRef={field.ref}
                onChange={(next) => setValue("completedAt", next, { shouldDirty: true, shouldValidate: true })}
              />
            )}
          />
        </Field>
        {total && (
          <p role="status" className="text-sm text-muted-foreground">
            {t("calculatedTotal")} <span className="font-medium text-foreground tabular">{money(total)}</span>
          </p>
        )}
      </FormDialogBody>
      <FormDialogFooter submitting={isSubmitting} submitLabel={t("completeService")} />
    </form>
  );
}
