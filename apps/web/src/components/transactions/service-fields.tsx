import type { ServicePricing, ServiceStatus, ServiceType } from "@naji/schemas";
import { Controller, type FieldErrors, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { hourlyTotal, totalMinutes } from "@/components/transactions/service-total";
import type { TransactionFormValues } from "@/components/transactions/transaction-values";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldControl } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toIsoDateTime } from "@/shared/format/date";
import { parseMoneyInput } from "@/shared/format/money";
import { useFormat } from "@/shared/i18n/use-format";

const STATUSES: ServiceStatus[] = ["IN_PROGRESS", "COMPLETED", "CANCELED"];
const PRICINGS: ServicePricing[] = ["FIXED", "HOURLY"];

type ServiceFieldsProps = {
  form: UseFormReturn<TransactionFormValues>;
  errors: FieldErrors<TransactionFormValues>;
  serviceTypes: ServiceType[];
  hasGame: boolean;
  maskPrice: (value: string, inputType: string, onChange: (next: string) => void) => void;
  onPricePaste: () => void;
};

export function ServiceFields({ form, errors, serviceTypes, hasGame, maskPrice, onPricePaste }: ServiceFieldsProps) {
  const { t } = useTranslation("transactions");
  const { locale, money } = useFormat();
  const { control, setValue, register } = form;
  const [status, pricing, price, hours, minutes] = useWatch({
    control,
    name: ["status", "pricing", "price", "hours", "minutes"],
  });
  const hourly = pricing === "HOURLY";
  const completed = status === "COMPLETED";
  const billable = hourly ? totalMinutes(hours, minutes) : undefined;
  const rate = parseMoneyInput(price, locale);
  const estimate =
    hourly && rate && billable !== undefined && Number.isFinite(billable) && billable > 0
      ? hourlyTotal(rate, billable)
      : undefined;

  function changeStatus(next: ServiceStatus) {
    setValue("status", next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });

    if (next === "COMPLETED") {
      if (!form.getValues("completedAt")) {
        setValue("completedAt", toIsoDateTime(new Date()), { shouldDirty: true });
      }

      return;
    }

    setValue("completedAt", "", { shouldDirty: true });
    form.clearErrors("completedAt");
  }

  return (
    <>
      <Field label={t("serviceCategory")} htmlFor="tx-service-type" error={errors.serviceTypeId?.message}>
        <Controller
          control={control}
          name="serviceTypeId"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} disabled={!hasGame}>
              <FieldControl>
                <SelectTrigger
                  id="tx-service-type"
                  ref={field.ref}
                  aria-label={t("serviceCategory")}
                  className="w-full"
                >
                  <SelectValue placeholder={t("chooseCategory")} />
                </SelectTrigger>
              </FieldControl>
              <SelectContent>
                {serviceTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {hasGame && serviceTypes.length === 0 && (
          <p className="text-xs text-muted-foreground">{t("noServiceCategories")}</p>
        )}
      </Field>
      <Field label={t("startedAt")} htmlFor="tx-started" error={errors.startedAt?.message}>
        <Controller
          control={control}
          name="startedAt"
          render={({ field }) => (
            <DatePicker
              id="tx-started"
              value={field.value}
              invalid={Boolean(errors.startedAt)}
              triggerRef={field.ref}
              onChange={(next) => setValue("startedAt", next, { shouldDirty: true, shouldValidate: true })}
            />
          )}
        />
      </Field>
      <Field label={t("status")} htmlFor="tx-status">
        <ToggleGroup
          type="single"
          variant="outline"
          id="tx-status"
          value={status}
          aria-label={t("status")}
          className="w-full"
          onValueChange={(next) => next && changeStatus(next as ServiceStatus)}
        >
          {STATUSES.map((value) => (
            <ToggleGroupItem key={value} value={value} className="flex-1 whitespace-normal">
              {t(`statuses.${value}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
      <Field label={t("pricing")} htmlFor="tx-pricing">
        <ToggleGroup
          type="single"
          variant="outline"
          id="tx-pricing"
          value={pricing}
          aria-label={t("pricing")}
          className="w-full"
          onValueChange={(next) => next && setValue("pricing", next as ServicePricing, { shouldDirty: true })}
        >
          {PRICINGS.map((value) => (
            <ToggleGroupItem key={value} value={value} className="flex-1">
              {t(`pricings.${value}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
      <Field label={hourly ? t("hourlyRate") : t("price")} htmlFor="tx-price" error={errors.price?.message}>
        <Controller
          control={control}
          name="price"
          render={({ field }) => (
            <FieldControl>
              <Input
                id="tx-price"
                inputMode="decimal"
                autoComplete="off"
                placeholder={money("0")}
                value={field.value}
                ref={field.ref}
                onBlur={field.onBlur}
                onPaste={onPricePaste}
                onChange={(event) =>
                  maskPrice(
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
      {hourly && (
        <fieldset className="flex flex-col gap-1.5" aria-describedby="tx-duration-help">
          <legend className="text-sm leading-none font-medium">{t("billableDuration")}</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-3">
            <Field label={t("hours")} htmlFor="tx-hours" error={errors.hours?.message}>
              <FieldControl>
                <Input
                  id="tx-hours"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  onFocus={(event) => event.target.select()}
                  {...register("hours")}
                />
              </FieldControl>
            </Field>
            <Field label={t("minutes")} htmlFor="tx-minutes" error={errors.minutes?.message}>
              <FieldControl>
                <Input
                  id="tx-minutes"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  onFocus={(event) => event.target.select()}
                  {...register("minutes")}
                />
              </FieldControl>
            </Field>
          </div>
          <p id="tx-duration-help" className="text-xs text-muted-foreground">
            {completed ? t("durationRequired") : t("durationOptional")}
          </p>
        </fieldset>
      )}
      {estimate && (
        <p role="status" className="text-sm text-muted-foreground">
          {t(completed ? "calculatedTotal" : "estimatedTotal")}{" "}
          <span className="font-medium text-foreground tabular">{money(estimate)}</span>
        </p>
      )}
      {completed && (
        <Field label={t("completedAt")} htmlFor="tx-completed" error={errors.completedAt?.message}>
          <Controller
            control={control}
            name="completedAt"
            render={({ field }) => (
              <DatePicker
                id="tx-completed"
                value={field.value}
                invalid={Boolean(errors.completedAt)}
                triggerRef={field.ref}
                onChange={(next) => setValue("completedAt", next, { shouldDirty: true, shouldValidate: true })}
              />
            )}
          />
        </Field>
      )}
    </>
  );
}
