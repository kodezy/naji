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

export function fieldError(path: string, message: string): AppError {
  return new AppError(400, "VALIDATION_ERROR", "Invalid request", [{ code: "custom", path: [path], message }]);
}

export function kindMismatch(): AppError {
  return new AppError(422, "RECORD_KIND_MISMATCH", "The record kind of a transaction cannot be changed");
}

export type MediaRejection = "unsupported-type" | "too-large" | "empty" | "invalid-content" | "extension-mismatch";

export function invalidMedia(reason: MediaRejection = "invalid-content"): AppError {
  return new AppError(422, "INVALID_MEDIA", "The file is not a supported attachment", { reason });
}

export function rateLimited(): AppError {
  return new AppError(429, "RATE_LIMITED", "Too many requests");
}
