import { ApiRequestError } from "@/shared/api/client";
import i18n from "@/shared/i18n/i18n";

export function describeApiError(error: unknown): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  return i18n.t("unreachable", { ns: "errors" });
}

export function isDuplicateName(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError && error.code === "DUPLICATE_NAME";
}
