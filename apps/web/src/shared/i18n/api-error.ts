import i18n from "./i18n";

const API_CODES = [
  "INVALID_ORIGIN",
  "RATE_LIMITED",
  "CONFLICT",
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "INVALID_MEDIA",
  "INTERNAL_ERROR",
  "UNAUTHENTICATED",
  "MEDIA_LIMIT",
  "INVALID_REFERENCE",
  "IN_USE",
  "IDEMPOTENCY_KEY_REUSED",
  "DUPLICATE_NAME",
] as const;

type ApiCode = (typeof API_CODES)[number];

function isApiCode(code: string): code is ApiCode {
  return (API_CODES as readonly string[]).includes(code);
}

export function apiErrorMessage(code: string, fallback: string): string {
  if (!isApiCode(code)) {
    return fallback;
  }

  return i18n.t(code, { ns: "errors", defaultValue: fallback });
}
