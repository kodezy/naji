import { Prisma } from "@naji/database";

const FOREIGN_KEY_VIOLATION = "P2003";
const RAW_QUERY_FAILED = "P2010";
const POSTGRES_FOREIGN_KEY_VIOLATION = "23503";

export function isForeignKeyViolation(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }

  return (
    error.code === FOREIGN_KEY_VIOLATION ||
    (error.code === RAW_QUERY_FAILED && JSON.stringify(error.meta).includes(POSTGRES_FOREIGN_KEY_VIOLATION))
  );
}
