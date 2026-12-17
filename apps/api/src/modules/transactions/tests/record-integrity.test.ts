import { transactionPageSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import { createLedgerFixture, type LedgerFixture, postTransaction } from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const STARTED_AT = new Date("2026-11-30T09:00:00.000Z");

describe("transaction record integrity", () => {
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
    const prisma = app.get(PrismaService);
    const f = await createLedgerFixture(app);
    const { id: userId } = await prisma.user.findFirstOrThrow();
    const serviceType = await prisma.serviceType.create({ data: { userId, gameId: f.gameId, name: "Hunt" } });

    return { prisma, f, userId, serviceTypeId: serviceType.id };
  }

  function createService(
    prisma: PrismaService,
    { userId, f, serviceTypeId }: { userId: string; f: LedgerFixture; serviceTypeId: string },
    overrides: { stockId?: string } = {},
  ) {
    return prisma.transaction.create({
      data: {
        userId,
        recordKind: "SERVICE",
        gameId: f.gameId,
        occurredOn: STARTED_AT,
        ...overrides,
        serviceDetail: {
          create: {
            userId,
            serviceTypeId,
            status: "IN_PROGRESS",
            pricing: "FIXED",
            price: "120.00",
            startedAt: STARTED_AT,
          },
        },
      },
    });
  }

  it("rejects an asset transaction without its stock", async () => {
    const { prisma, f, userId } = await setup();

    await expect(
      prisma.transaction.create({
        data: {
          userId,
          gameId: f.gameId,
          assetId: f.swordId,
          type: "BUY",
          quantity: 1n,
          total: "10.00",
          occurredOn: STARTED_AT,
          balanceQuantity: 0n,
          balanceCost: 0,
        },
      }),
    ).rejects.toThrow(/transaction_asset_fields/);
  });

  it("stores a service with its details and rejects one that keeps a stock reference", async () => {
    const context = await setup();
    const purchase = await postTransaction(context.f);
    const { stockId } = await context.prisma.transaction.findUniqueOrThrow({ where: { id: purchase.body.id } });

    const service = await createService(context.prisma, context);

    expect(service).toMatchObject({ recordKind: "SERVICE", stockId: null, total: null, profit: null });
    await expect(createService(context.prisma, context, { stockId: stockId ?? undefined })).rejects.toThrow(
      /transaction_service_fields/,
    );
  });

  it("rejects a service transaction without its details", async () => {
    const { prisma, f, userId } = await setup();

    await expect(
      prisma.transaction.create({ data: { userId, recordKind: "SERVICE", gameId: f.gameId, occurredOn: STARTED_AT } }),
    ).rejects.toThrow(/requires service details/);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it("keeps service type names unique per game regardless of case", async () => {
    const { app } = await ready;
    const { prisma, f, userId } = await setup();
    const other = await createLedgerFixture(app, "other@mail.com");
    const otherUser = await prisma.user.findFirstOrThrow({ where: { email: "other@mail.com" } });

    await expect(prisma.serviceType.create({ data: { userId, gameId: f.gameId, name: "hUNT" } })).rejects.toThrow(
      /Unique constraint/,
    );
    await expect(
      prisma.serviceType.create({ data: { userId: otherUser.id, gameId: other.gameId, name: "hunt" } }),
    ).resolves.toMatchObject({ name: "hunt" });
  });

  it("refuses to delete a service type used by a service", async () => {
    const context = await setup();

    await createService(context.prisma, context);

    await expect(context.prisma.serviceType.delete({ where: { id: context.serviceTypeId } })).rejects.toThrow(
      /serviceDetail_serviceTypeId_fkey/,
    );
    expect(await context.prisma.serviceType.count({ where: { id: context.serviceTypeId } })).toBe(1);
  });

  it("keeps asset history and reporting unchanged beside a stored service", async () => {
    const context = await setup();
    const { f } = context;

    await postTransaction(f, { quantity: 2, total: "100.00" });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "80.00", occurredOn: "2026-11-02T00:00" });
    await createService(context.prisma, context);

    const list = transactionPageSchema.parse((await f.agent.get("/api/transactions")).body);
    const summary = await f.agent.get("/api/performance/summary?from=2026-11-01&to=2026-11-30");
    const late = await postTransaction(f, {
      type: "SELL",
      quantity: 1,
      total: "70.00",
      occurredOn: "2026-12-01T00:00",
    });

    expect(list.items.map(({ type, profit }) => [type, profit])).toEqual([
      ["SELL", "30.00"],
      ["BUY", null],
    ]);
    expect(summary.body).toEqual({
      totalPurchases: "100.00",
      totalSales: "80.00",
      realizedProfit: "30.00",
      transactions: 2,
    });
    expect(late.body).toMatchObject({ costOfSale: "50.00", profit: "20.00" });
  });
});
