import i18n from "@/shared/i18n/i18n";

const AUTH_CODES = [
  "INVALID_PASSWORD",
  "INVALID_EMAIL_OR_PASSWORD",
  "INVALID_EMAIL",
  "EMAIL_NOT_VERIFIED",
  "FAILED_TO_CREATE_SESSION",
  "USER_ALREADY_EXISTS",
] as const;

type AuthCode = (typeof AUTH_CODES)[number];

function isAuthCode(code: string): code is AuthCode {
  return (AUTH_CODES as readonly string[]).includes(code);
}

export function authClientErrorMessage(
  error: { code?: string; status?: number; message?: string },
  fallback: string,
): string {
  if (error.status === 429 || /too many requests/i.test(error.message ?? "")) {
    return i18n.t("RATE_LIMITED_AUTH", { ns: "errors" });
  }

  if (error.code && isAuthCode(error.code)) {
    return i18n.t(error.code, { ns: "errors", defaultValue: error.message ?? fallback });
  }

  return error.message ?? fallback;
}
