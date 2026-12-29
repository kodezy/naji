import type { Account, Server } from "@naji/schemas";
import { Controller, type FieldErrors, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { Field, FieldControl } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { TransactionFormValues } from "@/features/transactions/form/values/shared";

const NONE = "__none__";

type LocationFieldsProps = {
  form: UseFormReturn<TransactionFormValues>;
  errors: FieldErrors<TransactionFormValues>;
  accounts: Account[];
  servers: Server[];
  hasGame: boolean;
  onChange: (next: string, apply: (value: string) => void) => void;
};

export function LocationFields({ form, errors, accounts, servers, hasGame, onChange }: LocationFieldsProps) {
  const { t } = useTranslation("transactions");
  const fields = [
    { name: "accountId", id: "tx-account", label: t("account"), noneLabel: t("noAccount"), options: accounts },
    { name: "serverId", id: "tx-server", label: t("server"), noneLabel: t("noServer"), options: servers },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-3">
      {fields.map(({ name, id, label, noneLabel, options }) => (
        <Field key={name} label={label} htmlFor={id} error={errors[name]?.message}>
          <Controller
            control={form.control}
            name={name}
            render={({ field }) => (
              <Select
                value={field.value || NONE}
                onValueChange={(next) => onChange(next === NONE ? "" : next, field.onChange)}
                disabled={!hasGame}
              >
                <FieldControl>
                  <SelectTrigger id={id} ref={field.ref} aria-label={label} className="w-full">
                    <SelectValue placeholder={noneLabel} />
                  </SelectTrigger>
                </FieldControl>
                <SelectContent>
                  <SelectItem value={NONE}>{noneLabel}</SelectItem>
                  {options.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      ))}
    </div>
  );
}
