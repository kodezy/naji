import { useRef } from "react";
import { type Control, Controller } from "react-hook-form";

import { FieldControl } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { TransactionFormValues } from "@/features/transactions/form/values/shared";
import { useFormat } from "@/shared/i18n/use-format";

type MoneyInputProps = {
  id: string;
  name: "total" | "price";
  control: Control<TransactionFormValues>;
};

export function MoneyInput({ id, name, control }: MoneyInputProps) {
  const { maskMoney, money } = useFormat();
  const pastePending = useRef(false);

  function mask(value: string, nativeEvent: Event) {
    const inputType = "inputType" in nativeEvent ? nativeEvent.inputType : undefined;
    const pasted = pastePending.current || inputType === "insertFromPaste" || inputType === "insertFromDrop";

    pastePending.current = false;

    return maskMoney(value, pasted ? "paste" : "type");
  }

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <FieldControl>
          <Input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            placeholder={money("0")}
            value={field.value}
            ref={field.ref}
            onBlur={field.onBlur}
            onPaste={() => {
              pastePending.current = true;
            }}
            onChange={(event) => field.onChange(mask(event.target.value, event.nativeEvent))}
          />
        </FieldControl>
      )}
    />
  );
}
