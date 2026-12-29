import { setTimeout as sleep } from "node:timers/promises";

import type { Prisma } from "@naji/database";

import type { PrismaService } from "../../src/shared/prisma/prisma.service.js";

const POLL_MS = 20;
const MAX_POLLS = 100;
const HOLD_TIMEOUT_MS = 10_000;

export async function waitForLocks(prisma: PrismaService, count: number): Promise<void> {
  for (let poll = 0; poll < MAX_POLLS; poll += 1) {
    const [row] = await prisma.$queryRaw<{ waiting: bigint }[]>`
      SELECT count(*) AS waiting FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'
    `;

    if (Number(row?.waiting) >= count) {
      return;
    }

    await sleep(POLL_MS);
  }

  throw new Error(`Fewer than ${count} sessions are waiting for a lock`);
}

export function queueBehindStocks<T>(prisma: PrismaService, requests: (() => PromiseLike<T>)[]): Promise<T[]> {
  return queueBehind(prisma, (tx) => tx.$queryRaw`SELECT "id" FROM "stock" ORDER BY "id" FOR UPDATE`, requests);
}

export function queueBehindUsers<T>(prisma: PrismaService, requests: (() => PromiseLike<T>)[]): Promise<T[]> {
  return queueBehind(prisma, (tx) => tx.$queryRaw`SELECT "id" FROM "user" ORDER BY "id" FOR UPDATE`, requests);
}

export async function queueBehind<T>(
  prisma: PrismaService,
  hold: (tx: Prisma.TransactionClient) => PromiseLike<unknown>,
  requests: (() => PromiseLike<T>)[],
): Promise<T[]> {
  const sent = await prisma.$transaction(
    async (tx) => {
      await hold(tx);

      const waiting: Promise<T>[] = [];

      for (const request of requests) {
        waiting.push(Promise.resolve(request()));
        await waitForLocks(prisma, waiting.length);
      }

      return waiting;
    },
    { timeout: HOLD_TIMEOUT_MS },
  );

  return Promise.all(sent);
}
