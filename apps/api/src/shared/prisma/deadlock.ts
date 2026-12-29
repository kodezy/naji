import { Prisma } from "@naji/database";

const TRANSACTION_CONFLICT = "P2034";
const RAW_QUERY_FAILED = "P2010";
const POSTGRES_DEADLOCK = "40P01";

export function isDeadlock(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }

  return (
    error.code === TRANSACTION_CONFLICT ||
    (error.code === RAW_QUERY_FAILED && JSON.stringify(error.meta).includes(POSTGRES_DEADLOCK))
  );
}
