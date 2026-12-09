import { type ComponentProps, forwardRef } from "react";
import PhoneInput, { parsePhoneNumber, type Value } from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import "react-phone-number-input/style.css";

import "./phone-field.css";

const E164 = /^\+[1-9]\d{1,14}$/;

type PhoneFieldProps = {
  id: string;
  value: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  onBlur: () => void;
  onChange: (value: string) => void;
};

export function toPhoneInputValue(phone: string | null | undefined): string {
  const trimmed = phone?.trim() ?? "";

  if (!trimmed) {
    return "";
  }

  if (E164.test(trimmed)) {
    return trimmed;
  }

  return parsePhoneNumber(trimmed, "BR")?.number ?? "";
}

export function PhoneField(props: PhoneFieldProps) {
  const { id, value, onBlur, onChange } = props;
  const invalid = props["aria-invalid"];

  return (
    <PhoneInput
      id={id}
      flags={flags}
      international
      limitMaxLength
      defaultCountry="BR"
      countryOptionsOrder={["BR", "|", "..."]}
      addInternationalOption
      value={(value || undefined) as Value | undefined}
      numberInputProps={{ "aria-invalid": invalid, "aria-describedby": props["aria-describedby"] }}
      countrySelectProps={{ "aria-label": "Country" }}
      containerComponentProps={{ "data-invalid": invalid ? "true" : undefined }}
      inputComponent={PhoneNumberInput}
      onBlur={onBlur}
      onChange={(next) => onChange(next ?? "")}
    />
  );
}

const PhoneNumberInput = forwardRef<HTMLInputElement, ComponentProps<"input">>(function PhoneNumberInput(props, ref) {
  return <input {...props} ref={ref} type="tel" autoComplete="tel" />;
});
