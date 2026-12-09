export const AUTH_RATE_LIMITED_MESSAGE = "Too many attempts. Wait a minute and try again.";

export function authClientErrorMessage(error: { status?: number; message?: string }, fallback: string): string {
  if (error.status === 429 || /too many requests/i.test(error.message ?? "")) {
    return AUTH_RATE_LIMITED_MESSAGE;
  }

  return error.message ?? fallback;
}
