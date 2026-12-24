import { Prisma } from "@naji/database";

const RECORD_NOT_FOUND = "P2025";

export function isMissingRecord(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === RECORD_NOT_FOUND;
}
