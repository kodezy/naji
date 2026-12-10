import { isErrorKey } from "./error-key";
import i18n from "./i18n";

export function apiErrorMessage(code: string, fallback: string): string {
  return isErrorKey(code) ? i18n.t(code, { ns: "errors", defaultValue: fallback }) : fallback;
}
