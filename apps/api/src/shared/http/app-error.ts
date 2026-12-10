import { MAX_TRANSACTION_PHOTOS } from "@naji/schemas";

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

export function invalidReference(message: string): AppError {
  return new AppError(422, "INVALID_REFERENCE", message);
}

export function invalidMedia(): AppError {
  return new AppError(422, "INVALID_MEDIA", "The file is not a valid photo");
}

export function mediaLimit(): AppError {
  return new AppError(422, "MEDIA_LIMIT", `A transaction can have at most ${MAX_TRANSACTION_PHOTOS} photos`);
}

export function rateLimited(): AppError {
  return new AppError(429, "RATE_LIMITED", "Too many requests");
}
