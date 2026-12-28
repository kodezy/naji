import { assetTransactionPageSchema } from "@naji/schemas";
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

    return { prisma, f, userId };
  }

  function createService(
    prisma: PrismaService,
    { userId, f }: { userId: string; f: LedgerFixture },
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
            serviceId: f.nightRunId,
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

  it("keeps service category names unique per game regardless of case", async () => {
    const { app } = await ready;
    const { prisma, f, userId } = await setup();
    const other = await createLedgerFixture(app, "other@mail.com");

    await expect(prisma.serviceCategory.create({ data: { userId, gameId: f.gameId, name: "lEVEL" } })).rejects.toThrow(
      /Unique constraint/,
    );
    expect(
      await prisma.serviceCategory.count({ where: { name: "Level", gameId: { in: [f.gameId, other.gameId] } } }),
    ).toBe(2);
  });

  it("keeps service names unique per game regardless of case", async () => {
    const { prisma, f, userId } = await setup();

    await expect(
      prisma.service.create({ data: { userId, gameId: f.gameId, serviceCategoryId: f.levelId, name: "NIGHT RUN" } }),
    ).rejects.toThrow(/Unique constraint/);
  });

  it("refuses to delete a service category used by a service", async () => {
    const { prisma, f } = await setup();

    await expect(prisma.serviceCategory.delete({ where: { id: f.levelId } })).rejects.toThrow(
      /service_serviceCategoryId_fkey/,
    );
    expect(await prisma.serviceCategory.count({ where: { id: f.levelId } })).toBe(1);
  });

  it("refuses to delete a service used by a transaction", async () => {
    const context = await setup();

    await createService(context.prisma, context);

    await expect(context.prisma.service.delete({ where: { id: context.f.nightRunId } })).rejects.toThrow(
      /serviceDetail_serviceId_fkey/,
    );
    expect(await context.prisma.service.count({ where: { id: context.f.nightRunId } })).toBe(1);
  });

  it("rejects a service transaction that uses a service of another game", async () => {
    const { app } = await ready;
    const { prisma, f, userId } = await setup();
    const other = await createLedgerFixture(app, "other@mail.com");

    await expect(
      prisma.transaction.create({
        data: {
          userId,
          recordKind: "SERVICE",
          gameId: f.gameId,
          occurredOn: STARTED_AT,
          serviceDetail: {
            create: {
              userId,
              serviceId: other.nightRunId,
              status: "IN_PROGRESS",
              pricing: "FIXED",
              price: "120.00",
              startedAt: STARTED_AT,
            },
          },
        },
      }),
    ).rejects.toThrow(/must use its owner and game/);
  });

  it("keeps asset history and reporting unchanged beside a stored service", async () => {
    const context = await setup();
    const { f } = context;

    await postTransaction(f, { quantity: 2, total: "100.00" });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "80.00", occurredOn: "2026-11-02T00:00" });
    await createService(context.prisma, context);

    const list = assetTransactionPageSchema.parse((await f.agent.get("/api/transactions?recordKind=ASSET")).body);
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
      balance: "-20.00",
    });
    expect(late.body).toMatchObject({ costOfSale: "50.00", profit: "20.00" });
  });
});
