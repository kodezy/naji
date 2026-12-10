import { parsePhoneNumber } from "react-phone-number-input";

import { LOCALE_CONFIG, type Locale } from "@/shared/i18n/locale";

export function phoneDefaultCountry(locale: Locale): "BR" | "US" {
  return LOCALE_CONFIG[locale].phoneCountry;
}

export function formatPhone(value: string, locale: Locale): string {
  const phone = parsePhoneNumber(value.trim(), phoneDefaultCountry(locale));

  if (!phone) {
    return value;
  }

  return phone.country === "BR" || phone.country === "US" ? phone.formatNational() : phone.formatInternational();
}
