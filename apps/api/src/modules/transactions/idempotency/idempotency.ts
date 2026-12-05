import type { Prisma } from "@naji/database";
import type { TransactionDto } from "@naji/schemas";

import { AppError } from "../../../shared/http/app-error.js";

type Tx = Prisma.TransactionClient;

export type KeyClaim = { replay: TransactionDto } | { replay: null };

export async function claimKey(tx: Tx, userId: string, key: string, hash: string): Promise<KeyClaim> {
  const inserted = await tx.$executeRaw`
    INSERT INTO "idempotencyKey" ("userId", "key", "requestHash")
    VALUES (${userId}, ${key}, ${hash})
    ON CONFLICT ("userId", "key") DO NOTHING
  `;

  if (inserted === 1) {
    return { replay: null };
  }

  const stored = await tx.idempotencyKey.findUniqueOrThrow({ where: { userId_key: { userId, key } } });

  if (stored.requestHash !== hash) {
    throw new AppError(422, "IDEMPOTENCY_KEY_REUSED", "This Idempotency-Key was already used with a different request");
  }

  return { replay: stored.response as TransactionDto };
}

export async function completeKey(tx: Tx, userId: string, key: string, response: TransactionDto): Promise<void> {
  await tx.idempotencyKey.update({
    where: { userId_key: { userId, key } },
    data: { transactionId: response.id, response },
  });
}
