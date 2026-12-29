import { isDeadlock } from "../prisma/deadlock.js";
import { isForeignKeyViolation } from "../prisma/foreign-key-violation.js";
import { isMissingRecord } from "../prisma/missing-record.js";
import { AppError, conflict, notFound } from "./app-error.js";

export function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) {
    return error;
  }

  if (isMissingRecord(error)) {
    return notFound();
  }

  if (isDeadlock(error)) {
    return conflict("Another change to the same records was being saved; try again");
  }

  return isForeignKeyViolation(error) ? conflict("A linked record changed during the request; try again") : null;
}
