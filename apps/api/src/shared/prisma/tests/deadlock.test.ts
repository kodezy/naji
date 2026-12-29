import type { Prisma } from "@naji/database";
import { apiErrorSchema, customerSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import { createLedgerFixture, postTransaction } from "../../../../test/support/ledger-fixture.js";
import { waitForLocks } from "../../../../test/support/locks.js";
import { PrismaService } from "../prisma.service.js";

type Lock = (tx: Prisma.TransactionClient) => Promise<unknown>;

const lockCustomers: Lock = (tx) => tx.$queryRaw`SELECT "id" FROM "customer" FOR UPDATE`;
const lockStocks: Lock = (tx) => tx.$queryRaw`SELECT "id" FROM "stock" FOR UPDATE`;
const lockTransactions: Lock = (tx) => tx.$queryRaw`SELECT "id" FROM "transaction" FOR UPDATE`;

describe("deadlock", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function setup() {
    const { app } = await ready;
    const f = await createLedgerFixture(app);
    const customer = customerSchema.parse((await f.agent.post("/api/customers").send({ name: "Ana" })).body);

    await postTransaction(f, { customerId: customer.id });

    return { prisma: app.get(PrismaService), f, customerId: customer.id };
  }

  function loseDeadlock<T>(prisma: PrismaService, request: () => PromiseLike<T>, first: Lock, second: Lock) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL deadlock_timeout = '1min'`;
      await first(tx);

      const response = Promise.resolve(request());

      await waitForLocks(prisma, 1);
      await second(tx);

      return { response: await response };
    });
  }

  it("answers a conflict and changes nothing when a customer delete loses", async () => {
    const { prisma, f, customerId } = await setup();

    const { response } = await loseDeadlock(
      prisma,
      () => f.agent.delete(`/api/customers/${customerId}`),
      lockTransactions,
      lockCustomers,
    );

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("CONFLICT");
    expect(await prisma.transaction.count({ where: { customerId } })).toBe(1);
  });

  it("answers a conflict and changes nothing when a trade loses while it waits for its stock", async () => {
    const { prisma, f, customerId } = await setup();

    const { response } = await loseDeadlock(
      prisma,
      () => postTransaction(f, { customerId }),
      lockStocks,
      lockCustomers,
    );

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("CONFLICT");
    expect(await prisma.transaction.count()).toBe(1);
  });
});
