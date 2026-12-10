import { type ApiError, apiErrorSchema } from "@naji/schemas";

const SAFE_METHODS = new Set(["GET", "HEAD"]);

export const RATE_LIMITED_MESSAGE = "Too many requests. Wait a moment and try again.";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, error: ApiError) {
    super(error.code === "RATE_LIMITED" ? RATE_LIMITED_MESSAGE : error.message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = error.code;
    this.details = error.details;
  }
}

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiRequestError && (error.status === 401 || error.status === 429)) {
    return false;
  }

  return failureCount < 1;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const method = (init.method ?? "GET").toUpperCase();

  if (!SAFE_METHODS.has(method) && !headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, { ...init, headers, credentials: "include" });
  const body: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(body);
    const error = parsed.success
      ? parsed.data
      : { code: "UNKNOWN_ERROR", message: response.statusText || "Request failed" };

    throw new ApiRequestError(response.status, error);
  }

  return body as T;
}
