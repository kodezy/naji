import { type ComponentProps, forwardRef } from "react";
import { useTranslation } from "react-i18next";
import PhoneInput, { parsePhoneNumber, type Value } from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import en from "react-phone-number-input/locale/en";
import ptBR from "react-phone-number-input/locale/pt-BR";
import "react-phone-number-input/style.css";

import { phoneDefaultCountry } from "@/shared/format/phone";
import type { Locale } from "@/shared/i18n/locale";
import { useLocale } from "@/shared/i18n/store";

import "./phone-field.css";

const E164 = /^\+[1-9]\d{1,14}$/;
const LABELS = { "en-US": en, "pt-BR": ptBR } as const;

type PhoneFieldProps = {
  id: string;
  value: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  onBlur: () => void;
  onChange: (value: string) => void;
};

export function toPhoneInputValue(phone: string | null | undefined, locale: Locale): string {
  const trimmed = phone?.trim() ?? "";

  if (!trimmed) {
    return "";
  }

  if (E164.test(trimmed)) {
    return trimmed;
  }

  return parsePhoneNumber(trimmed, phoneDefaultCountry(locale))?.number ?? "";
}

export function PhoneField(props: PhoneFieldProps) {
  const { id, value, onBlur, onChange } = props;
  const locale = useLocale();
  const { t } = useTranslation("customers");
  const country = phoneDefaultCountry(locale);
  const invalid = props["aria-invalid"];

  return (
    <PhoneInput
      id={id}
      flags={flags}
      labels={LABELS[locale]}
      international
      limitMaxLength
      defaultCountry={country}
      countryOptionsOrder={[country, "|", "..."]}
      addInternationalOption
      value={(value || undefined) as Value | undefined}
      numberInputProps={{ "aria-invalid": invalid, "aria-describedby": props["aria-describedby"] }}
      countrySelectProps={{ "aria-label": t("country") }}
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
