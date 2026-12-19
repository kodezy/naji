import { isErrorKey } from "@/shared/i18n/error-key";
import i18n from "@/shared/i18n/i18n";

export function apiErrorMessage(code: string, fallback: string): string {
  return isErrorKey(code) ? i18n.t(code, { ns: "errors", defaultValue: fallback }) : fallback;
}
