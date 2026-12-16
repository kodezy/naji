import type { Prisma } from "@naji/database";

import { AppError } from "../http/app-error.js";
import { requestHash } from "./request-hash.js";

type Claim = { userId: string; key: string; body: unknown };

export async function idempotent<T extends Prisma.InputJsonValue>(
  tx: Prisma.TransactionClient,
  { userId, key, body }: Claim,
  work: () => Promise<T>,
): Promise<T> {
  const hash = requestHash(body);
  const inserted = await tx.$executeRaw`
    INSERT INTO "idempotencyKey" ("userId", "key", "requestHash")
    VALUES (${userId}, ${key}, ${hash})
    ON CONFLICT ("userId", "key") DO NOTHING
  `;

  if (inserted !== 1) {
    const stored = await tx.idempotencyKey.findUniqueOrThrow({ where: { userId_key: { userId, key } } });

    if (stored.requestHash !== hash) {
      throw new AppError(
        422,
        "IDEMPOTENCY_KEY_REUSED",
        "This Idempotency-Key was already used with a different request",
      );
    }

    return stored.response as T;
  }

  const response = await work();

  await tx.idempotencyKey.update({ where: { userId_key: { userId, key } }, data: { response } });

  return response;
}
