import { ApiRequestError } from "@/shared/api/client";
import i18n from "@/shared/i18n/i18n";

export function describeCatalogError(error: unknown): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  return i18n.t("unreachable", { ns: "errors" });
}

export function isDuplicateName(error: unknown): boolean {
  return error instanceof ApiRequestError && error.code === "DUPLICATE_NAME";
}
