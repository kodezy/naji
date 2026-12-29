export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function unauthenticated(): AppError {
  return new AppError(401, "UNAUTHENTICATED", "Authentication required");
}

export function forbiddenScope(message: string): AppError {
  return new AppError(403, "FORBIDDEN_SCOPE", message);
}

export function notFound(): AppError {
  return new AppError(404, "NOT_FOUND", "Resource not found");
}

export function inUse(message: string, details?: unknown): AppError {
  return new AppError(409, "IN_USE", message, details);
}

export function conflict(message: string): AppError {
  return new AppError(409, "CONFLICT", message);
}

export function invalidReference(message: string, details?: unknown): AppError {
  return new AppError(422, "INVALID_REFERENCE", message, details);
}

export function stockLimit(): AppError {
  return new AppError(422, "STOCK_LIMIT", "The stock of this asset would exceed the largest quantity Naji can store");
}

export function fieldError(path: string, message: string): AppError {
  return new AppError(400, "VALIDATION_ERROR", "Invalid request", [{ code: "custom", path: [path], message }]);
}

export function kindMismatch(): AppError {
  return new AppError(422, "RECORD_KIND_MISMATCH", "The record kind of a transaction cannot be changed");
}

type MediaRejection = "unsupported-type" | "too-large" | "empty" | "invalid-content" | "extension-mismatch";

export function invalidMedia(reason: MediaRejection): AppError {
  return new AppError(422, "INVALID_MEDIA", "The file is not a supported attachment", { reason });
}

export function rateLimited(): AppError {
  return new AppError(429, "RATE_LIMITED", "Too many requests");
}

export function unavailable(): AppError {
  return new AppError(503, "UNAVAILABLE", "Service unavailable");
}
