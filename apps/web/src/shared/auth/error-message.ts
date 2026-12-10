import { isErrorKey } from "@/shared/i18n/error-key";
import i18n from "@/shared/i18n/i18n";

export function authClientErrorMessage(
  error: { code?: string; status?: number; message?: string },
  fallback: string,
): string {
  if (error.status === 429 || /too many requests/i.test(error.message ?? "")) {
    return i18n.t("RATE_LIMITED_AUTH", { ns: "errors" });
  }

  if (error.code && isErrorKey(error.code)) {
    return i18n.t(error.code, { ns: "errors", defaultValue: error.message ?? fallback });
  }

  return error.message ?? fallback;
}
