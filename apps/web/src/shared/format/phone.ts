import { parsePhoneNumber } from "react-phone-number-input";

export function formatPhone(value: string): string {
  const phone = parsePhoneNumber(value.trim(), "BR");

  if (!phone) {
    return value;
  }

  return phone.country === "BR" ? phone.formatNational() : phone.formatInternational();
}
