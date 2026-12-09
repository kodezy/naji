import { ApiRequestError } from "@/shared/api/client";

export function describeCatalogError(error: unknown, noun: string): string {
  if (error instanceof ApiRequestError) {
    if (error.code === "IN_USE") {
      return `This ${noun} is in use by transactions or other records, so it was kept.`;
    }

    if (error.code === "DUPLICATE_NAME") {
      return `A ${noun} with this name already exists.`;
    }

    return error.message;
  }

  return "Could not reach the server. Try again.";
}

export function isDuplicateName(error: unknown): boolean {
  return error instanceof ApiRequestError && error.code === "DUPLICATE_NAME";
}
