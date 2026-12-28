import type { Locale } from "@naji/schemas";
import { parsePhoneNumber } from "react-phone-number-input";

import { LOCALE_CONFIG } from "@/shared/i18n/locale";

export function phoneDefaultCountry(locale: Locale): "BR" | "US" {
  return LOCALE_CONFIG[locale].phoneCountry;
}

export function formatPhone(value: string): string {
  const phone = parsePhoneNumber(value);

  if (!phone) {
    return value;
  }

  return phone.country === "BR" || phone.country === "US" ? phone.formatNational() : phone.formatInternational();
}
