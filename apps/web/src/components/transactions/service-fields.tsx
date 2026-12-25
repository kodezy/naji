import type { Service, ServicePricing, ServiceStatus, ServiceType } from "@naji/schemas";
import { Controller, type FieldErrors, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { ReferenceCombobox } from "@/components/catalog/reference-combobox";
import { NewEntryCategorySelect } from "@/components/categories/new-entry-category-select";
import { ServiceStatusLabel } from "@/components/transactions/service-status";
import { hourlyTotal } from "@/components/transactions/service-total";
import type { TransactionFormValues } from "@/components/transactions/transaction-values";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field, FieldControl } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/shared/cn";
import { toIsoDateTime } from "@/shared/format/date";
import { parseHours } from "@/shared/format/hours";
import { parseMoneyInput } from "@/shared/format/money";
import { useFormat } from "@/shared/i18n/use-format";
import type { ReferencePick } from "@/shared/reference/reference-pick";

const STATUSES: ServiceStatus[] = ["IN_PROGRESS", "COMPLETED", "CANCELED"];
const PRICINGS: ServicePricing[] = ["FIXED", "HOURLY"];

type ServiceFieldsProps = {
  form: UseFormReturn<TransactionFormValues>;
  errors: FieldErrors<TransactionFormValues>;
  services: Service[];
  serviceTypes: ServiceType[];
  hasGame: boolean;
  referenceGameId: string | null;
  allowCreate: boolean;
  maskPrice: (value: string, inputType: string, onChange: (next: string) => void) => void;
  onPricePaste: () => void;
};

export function ServiceFields(props: ServiceFieldsProps) {
  const { form, errors, services, serviceTypes, hasGame, referenceGameId, allowCreate, maskPrice, onPricePaste } =
    props;
  const { t } = useTranslation("transactions");
  const { locale, money } = useFormat();
  const { control, setValue, register } = form;
  const [status, pricing, price, hours, newServiceName, newServiceReference] = useWatch({
    control,
    name: ["status", "pricing", "price", "hours", "newServiceName", "newServiceReference"],
  });
  const hourly = pricing === "HOURLY";
  const completed = status === "COMPLETED";
  const minutes = hourly ? parseHours(hours) : undefined;
  const rate = parseMoneyInput(price, locale);
  const estimate =
    rate && minutes !== undefined && Number.isFinite(minutes) && minutes > 0 ? hourlyTotal(rate, minutes) : undefined;

  function changeStatus(next: ServiceStatus, onChange: (value: ServiceStatus) => void) {
    onChange(next);

    if (next === "COMPLETED") {
      if (!form.getValues("completedAt")) {
        setValue("completedAt", toIsoDateTime(new Date()), { shouldDirty: true });
      }

      return;
    }

    setValue("completedAt", "", { shouldDirty: true });
    form.clearErrors("completedAt");
  }

  function changeService(id: string) {
    setValue("newServiceName", "");
    setValue("newServiceReference", null);
    setValue("newServiceTypeId", "");
    setValue("serviceId", id, { shouldDirty: true, shouldValidate: true });
  }

  function createService(name: string) {
    form.clearErrors("serviceId");
    setValue("serviceId", "", { shouldDirty: true });
    setValue("newServiceReference", null);
    setValue("newServiceName", name, { shouldDirty: true, shouldValidate: true });
  }

  function pickService(pick: ReferencePick) {
    form.clearErrors(["serviceId", "newServiceTypeId"]);
    setValue("serviceId", "", { shouldDirty: true });
    setValue("newServiceName", "");
    setValue("newServiceTypeId", "");
    setValue("newServiceReference", pick, { shouldDirty: true });
  }

  return (
    <>
      <Field label={t("service")} htmlFor="tx-service" error={errors.serviceId?.message}>
        <Controller
          control={control}
          name="serviceId"
          render={({ field }) => (
            <FieldControl>
              <ReferenceCombobox
                kind="services"
                referenceGameId={referenceGameId}
                picked={newServiceReference}
                id="tx-service"
                label={t("service")}
                placeholder={t("searchOrCreateService")}
                searchPlaceholder={t("searchService")}
                createLabel={(name) => t("createNamed", { name })}
                newLabel={(name) => t("newNamed", { name })}
                emptyText={t("noResults")}
                value={field.value}
                pendingName={newServiceName}
                records={services}
                allowCreate={allowCreate}
                disabled={!hasGame}
                triggerRef={field.ref}
                onSelect={changeService}
                onPick={pickService}
                onCreate={createService}
              />
            </FieldControl>
          )}
        />
      </Field>
      {(newServiceName || newServiceReference) && (
        <Field label={t("serviceCategory")} htmlFor="tx-service-type" error={errors.newServiceTypeId?.message}>
          <Controller
            control={control}
            name="newServiceTypeId"
            render={({ field }) => (
              <NewEntryCategorySelect
                id="tx-service-type"
                label={t("serviceCategory")}
                placeholder={t("chooseCategory")}
                categories={serviceTypes}
                picked={newServiceReference?.category}
                value={field.value}
                withIcons
                triggerRef={field.ref}
                onChange={field.onChange}
              />
            )}
          />
        </Field>
      )}
      {hasGame && newServiceName && serviceTypes.length === 0 && (
        <p className="text-xs text-muted-foreground">{t("noServiceCategories")}</p>
      )}
      <Field label={t("status")} htmlFor="tx-status">
        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={(next) => changeStatus(next as ServiceStatus, field.onChange)}>
              <SelectTrigger id="tx-status" ref={field.ref} aria-label={t("status")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    <ServiceStatusLabel status={value} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </Field>
      <Field label={t("startedAt")} htmlFor="tx-started" error={errors.startedAt?.message}>
        <Controller
          control={control}
          name="startedAt"
          render={({ field }) => (
            <DateTimePicker
              id="tx-started"
              value={field.value}
              invalid={Boolean(errors.startedAt)}
              triggerRef={field.ref}
              onChange={(next) => setValue("startedAt", next, { shouldDirty: true, shouldValidate: true })}
            />
          )}
        />
      </Field>
      {completed && (
        <Field label={t("completedAt")} htmlFor="tx-completed" error={errors.completedAt?.message}>
          <Controller
            control={control}
            name="completedAt"
            render={({ field }) => (
              <DateTimePicker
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
      <div className={cn("grid gap-3", hourly && "grid-cols-2")}>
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
          <Field label={t("hours")} htmlFor="tx-hours" error={errors.hours?.message}>
            <FieldControl>
              <Input
                id="tx-hours"
                inputMode="decimal"
                autoComplete="off"
                placeholder="10"
                onFocus={(event) => event.target.select()}
                {...register("hours")}
              />
            </FieldControl>
          </Field>
        )}
      </div>
      {estimate && (
        <p role="status" className="text-sm text-muted-foreground">
          {t(completed ? "calculatedTotal" : "estimatedTotal")}{" "}
          <span className="font-medium text-foreground tabular">{money(estimate)}</span>
        </p>
      )}
    </>
  );
}
