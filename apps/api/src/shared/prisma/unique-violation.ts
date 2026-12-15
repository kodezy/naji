import { AppError } from "../http/app-error.js";

const UNIQUE_VIOLATION = "P2002";

export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === UNIQUE_VIOLATION;
}

export async function uniqueName<T>(
  operation: () => Promise<T>,
  message = "A record with this name already exists",
  details?: unknown,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, "DUPLICATE_NAME", message, details);
    }

    throw error;
  }
}
