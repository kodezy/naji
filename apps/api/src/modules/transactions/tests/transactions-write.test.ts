import { randomUUID } from "node:crypto";

import { apiErrorSchema, assetSchema, assetTransactionSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postTransaction,
  signUp,
  transactionBody,
} from "../../../../test/support/ledger-fixture.js";
import { queueBehindStocks } from "../../../../test/support/locks.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { AssetTransactionsRepository } from "../assets/asset-transactions.repository.js";

type Fixture = LedgerFixture;

describe("transactions write path", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  const signedUp = async (email?: string) => signUp((await ready).app, email);
  const fixture = async (email?: string) => createLedgerFixture((await ready).app, email);
  const body = transactionBody;
  const post = postTransaction;

  async function stockOf(
    f: Fixture,
    accountId: string | null = f.accountId,
    assetId = f.swordId,
    serverId: string | null = f.serverId,
  ) {
    const { app } = await ready;
    const stock = await app.get(PrismaService).stock.findFirst({ where: { accountId, assetId, serverId } });

    return stock ? { quantity: stock.quantity, cost: stock.cost.toFixed(2) } : null;
  }

  async function snapshot() {
    const { app } = await ready;
    const prisma = app.get(PrismaService);
    const rows = await prisma.transaction.findMany({ orderBy: { sequence: "asc" } });
    const stocks = await prisma.stock.findMany({ orderBy: { id: "asc" } });

    return JSON.stringify({ rows, stocks }, (_key, value) => (typeof value === "bigint" ? value.toString() : value));
  }

  it("computes the buy-buy-sell scenario", async () => {
    const f = await fixture();

    await post(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-01T00:00" });
    await post(f, { quantity: 1, total: "160.00", occurredOn: "2026-11-02T00:00" });
    const sale = await post(f, { type: "SELL", quantity: 1, total: "180.00", occurredOn: "2026-11-03T00:00" });

    expect(sale.status).toBe(201);
    expect(assetTransactionSchema.parse(sale.body)).toMatchObject({
      costOfSale: "120.00",
      profit: "60.00",
      unitPrice: "180.00",
    });
    expect(await stockOf(f)).toEqual({ quantity: 2n, cost: "240.00" });
  });

  it("books an asset of the Currency category with or without a server", async () => {
    const f = await fixture();
    const without = await post(f, { assetId: f.goldId, serverId: undefined, quantity: 3000, total: "100.00" });
    const withServer = await post(f, {
      assetId: f.goldId,
      accountId: f.otherAccountId,
      quantity: 1000,
      total: "40.00",
    });

    expect(without.status).toBe(201);
    expect(assetTransactionSchema.parse(without.body)).toMatchObject({ server: null, asset: { name: "Gold" } });
    expect(withServer.status).toBe(201);
    expect(assetTransactionSchema.parse(withServer.body).serverId).toBe(f.serverId);
  });

  it("books an asset without an account or server onto its own stock", async () => {
    const f = await fixture();
    const response = await post(f, { accountId: undefined, serverId: undefined, quantity: 2, total: "200.00" });

    expect(response.status).toBe(201);
    expect(assetTransactionSchema.parse(response.body)).toMatchObject({
      accountId: null,
      account: null,
      serverId: null,
    });
    expect(await stockOf(f, null, f.swordId, null)).toEqual({ quantity: 2n, cost: "200.00" });
  });

  it("sells from the null-account pile and leaves a named-account sale on its own pile", async () => {
    const f = await fixture();

    await post(f, { accountId: undefined, serverId: undefined, quantity: 2, total: "200.00" });

    const sale = await post(f, {
      type: "SELL",
      accountId: undefined,
      serverId: undefined,
      quantity: 1,
      total: "150.00",
      occurredOn: "2026-11-05T00:00",
    });
    const named = await post(f, { type: "SELL", quantity: 1, total: "50.00", occurredOn: "2026-11-06T00:00" });

    expect(sale.status).toBe(201);
    expect(assetTransactionSchema.parse(sale.body)).toMatchObject({
      costOfSale: "100.00",
      profit: "50.00",
      account: null,
    });
    expect(named.status).toBe(201);
    expect(assetTransactionSchema.parse(named.body)).toMatchObject({ costOfSale: "0.00", profit: "50.00" });
    expect(await stockOf(f, null, f.swordId, null)).toEqual({ quantity: 1n, cost: "100.00" });
    expect(await stockOf(f)).toEqual({ quantity: 0n, cost: "0.00" });
  });

  it("records a sale on an account that holds no stock", async () => {
    const f = await fixture();

    await post(f, { quantity: 5, total: "500.00" });

    const response = await post(f, { type: "SELL", accountId: f.otherAccountId, quantity: 1, total: "50.00" });

    expect(response.status).toBe(201);
    expect(assetTransactionSchema.parse(response.body)).toMatchObject({ costOfSale: "0.00", profit: "50.00" });
    expect(await stockOf(f)).toEqual({ quantity: 5n, cost: "500.00" });
    expect(await stockOf(f, f.otherAccountId)).toEqual({ quantity: 0n, cost: "0.00" });
  });

  it("records a sale before any purchase", async () => {
    const f = await fixture();
    const response = await post(f, { type: "SELL", quantity: 2, total: "300.00" });

    expect(response.status).toBe(201);
    expect(assetTransactionSchema.parse(response.body)).toMatchObject({ costOfSale: "0.00", profit: "300.00" });
    expect(await stockOf(f)).toEqual({ quantity: 0n, cost: "0.00" });
  });

  it("deletes a buy that backed a sale and reprices that sale", async () => {
    const f = await fixture();
    const buy = assetTransactionSchema.parse((await post(f, { quantity: 2, total: "200.00" })).body);
    const sale = assetTransactionSchema.parse(
      (await post(f, { type: "SELL", quantity: 2, total: "300.00", occurredOn: "2026-11-05T00:00" })).body,
    );

    expect((await f.agent.delete(`/api/transactions/${buy.id}`)).status).toBe(204);

    const { app } = await ready;
    const row = await app.get(PrismaService).transaction.findUniqueOrThrow({ where: { id: sale.id } });

    expect(row.costOfSale?.toFixed(2)).toBe("0.00");
    expect(row.profit?.toFixed(2)).toBe("300.00");
    expect(await stockOf(f)).toEqual({ quantity: 0n, cost: "0.00" });
  });

  it("deletes a transaction and rebuilds the stock", async () => {
    const f = await fixture();
    const first = assetTransactionSchema.parse((await post(f, { quantity: 1, total: "100.00" })).body);

    await post(f, { quantity: 1, total: "300.00", occurredOn: "2026-11-02T00:00" });

    expect((await f.agent.delete(`/api/transactions/${first.id}`)).status).toBe(204);
    expect(await stockOf(f)).toEqual({ quantity: 1n, cost: "300.00" });
  });

  describe("catalog deletes and empty stock", () => {
    it.each([
      { name: "account", path: (f: Fixture) => `/api/accounts/${f.accountId}` },
      { name: "server", path: (f: Fixture) => `/api/servers/${f.serverId}` },
      { name: "asset", path: (f: Fixture) => `/api/assets/${f.swordId}` },
    ])("rejects deleting the $name when it has transactions", async ({ path }) => {
      const f = await fixture();

      await post(f);

      const response = await f.agent.delete(path(f));

      expect(response.status).toBe(409);
      expect(apiErrorSchema.parse(response.body).code).toBe("IN_USE");
    });

    it.each([
      { name: "account", path: (f: Fixture) => `/api/accounts/${f.accountId}` },
      { name: "server", path: (f: Fixture) => `/api/servers/${f.serverId}` },
      { name: "asset", path: (f: Fixture) => `/api/assets/${f.swordId}` },
    ])("deletes the $name and its empty stock after its transactions are deleted", async ({ path }) => {
      const { app } = await ready;
      const f = await fixture();
      const created = assetTransactionSchema.parse((await post(f)).body);

      expect((await f.agent.delete(`/api/transactions/${created.id}`)).status).toBe(204);
      expect(await app.get(PrismaService).stock.count()).toBe(1);
      expect((await f.agent.delete(path(f))).status).toBe(204);
      expect(await app.get(PrismaService).stock.count()).toBe(0);
    });

    it("deletes the old account after its only transaction moves to another account", async () => {
      const { app } = await ready;
      const f = await fixture();
      const created = assetTransactionSchema.parse((await post(f)).body);
      const moved = await f.agent
        .patch(`/api/transactions/${created.id}`)
        .send({ ...body(f, { accountId: f.otherAccountId }), assetId: f.swordId });

      expect(moved.status).toBe(200);
      expect((await f.agent.delete(`/api/accounts/${f.accountId}`)).status).toBe(204);
      expect(await app.get(PrismaService).stock.count()).toBe(1);
    });
  });

  describe("bulk delete", () => {
    const bulk = (f: LedgerFixture, ids: string[]) => f.agent.post("/api/transactions/bulk-delete").send({ ids });

    it("deletes several transactions and rebuilds each stock once", async () => {
      const f = await fixture();
      const first = assetTransactionSchema.parse((await post(f, { quantity: 1, total: "100.00" })).body);
      const second = assetTransactionSchema.parse(
        (await post(f, { quantity: 1, total: "300.00", occurredOn: "2026-11-02T00:00" })).body,
      );
      const other = assetTransactionSchema.parse(
        (await post(f, { accountId: f.otherAccountId, quantity: 4, total: "400.00", occurredOn: "2026-11-03T00:00" }))
          .body,
      );

      await post(f, { quantity: 2, total: "700.00", occurredOn: "2026-11-04T00:00" });

      expect((await bulk(f, [first.id, second.id, other.id])).status).toBe(204);
      expect(await stockOf(f)).toEqual({ quantity: 2n, cost: "700.00" });
      expect(await stockOf(f, f.otherAccountId)).toEqual({ quantity: 0n, cost: "0.00" });

      const { app } = await ready;

      expect(await app.get(PrismaService).transaction.count()).toBe(1);
    });

    it("recalculates a later sale when its buys go together", async () => {
      const f = await fixture();
      const buy = assetTransactionSchema.parse((await post(f, { quantity: 2, total: "200.00" })).body);

      await post(f, { quantity: 2, total: "400.00", occurredOn: "2026-11-02T00:00" });

      const sale = assetTransactionSchema.parse(
        (await post(f, { type: "SELL", quantity: 1, total: "300.00", occurredOn: "2026-11-05T00:00" })).body,
      );

      expect((await bulk(f, [buy.id])).status).toBe(204);

      const { app } = await ready;
      const row = await app.get(PrismaService).transaction.findUniqueOrThrow({ where: { id: sale.id } });

      expect(row.costOfSale?.toFixed(2)).toBe("200.00");
    });

    it("deletes a buy together with the sale it backs", async () => {
      const f = await fixture();
      const buy = assetTransactionSchema.parse((await post(f, { quantity: 2, total: "200.00" })).body);
      const sale = assetTransactionSchema.parse(
        (await post(f, { type: "SELL", quantity: 2, total: "300.00", occurredOn: "2026-11-05T00:00" })).body,
      );

      expect((await bulk(f, [buy.id, sale.id])).status).toBe(204);
    });

    it("deletes a buy a later sale drew from and reprices that sale", async () => {
      const f = await fixture();
      const buy = assetTransactionSchema.parse((await post(f, { quantity: 2, total: "200.00" })).body);
      const extra = assetTransactionSchema.parse(
        (await post(f, { assetId: f.goldId, serverId: undefined, quantity: 10, total: "10.00" })).body,
      );
      const sale = assetTransactionSchema.parse(
        (await post(f, { type: "SELL", quantity: 2, total: "300.00", occurredOn: "2026-11-05T00:00" })).body,
      );

      expect((await bulk(f, [extra.id, buy.id])).status).toBe(204);

      const { app } = await ready;
      const row = await app.get(PrismaService).transaction.findUniqueOrThrow({ where: { id: sale.id } });

      expect(row.costOfSale?.toFixed(2)).toBe("0.00");
      expect(row.profit?.toFixed(2)).toBe("300.00");
      expect(await stockOf(f)).toEqual({ quantity: 0n, cost: "0.00" });
    });

    it("returns 404 for any unknown or foreign id and deletes nothing", async () => {
      const f = await fixture();
      const mine = assetTransactionSchema.parse((await post(f, { quantity: 1, total: "100.00" })).body);
      const { app } = await ready;
      const intruder = await signUp(app, "intruder@mail.com");
      const before = await snapshot();

      expect((await bulk(f, [mine.id, "missing"])).status).toBe(404);
      expect((await intruder.post("/api/transactions/bulk-delete").send({ ids: [mine.id] })).status).toBe(404);
      expect(await snapshot()).toBe(before);
    });

    it("validates the ids", async () => {
      const f = await fixture();

      for (const ids of [[], ["a", "a"], Array.from({ length: 101 }, (_, index) => `id${index}`)]) {
        expect((await bulk(f, ids)).status).toBe(400);
      }

      expect((await f.agent.post("/api/transactions/bulk-delete").send({})).status).toBe(400);
    });
  });

  it("recalculates a later sale when a buy is inserted retroactively", async () => {
    const f = await fixture();

    await post(f, { quantity: 1, total: "100.00", occurredOn: "2026-11-01T00:00" });

    const sale = assetTransactionSchema.parse(
      (await post(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-10T00:00" })).body,
    );

    expect(sale.costOfSale).toBe("100.00");

    await post(f, { quantity: 1, total: "50.00", occurredOn: "2026-10-01T00:00" });

    const { app } = await ready;
    const row = await app.get(PrismaService).transaction.findUniqueOrThrow({ where: { id: sale.id } });

    expect(row.costOfSale?.toFixed(2)).toBe("75.00");
    expect(row.profit?.toFixed(2)).toBe("75.00");
    expect(await stockOf(f)).toEqual({ quantity: 1n, cost: "75.00" });
  });

  it("reprices thousands of later trades when a buy is inserted before them", { timeout: 30_000 }, async () => {
    const { app } = await ready;
    const f = await fixture();
    const first = assetTransactionSchema.parse((await post(f, { occurredOn: "2026-01-01T00:00" })).body);
    const prisma = app.get(PrismaService);
    const { id: _, sequence: __, ...stored } = await prisma.transaction.findUniqueOrThrow({ where: { id: first.id } });
    const later = 8000;

    await prisma.transaction.createMany({
      data: Array.from({ length: later }, (_, index) => ({
        ...stored,
        type: index === later - 1 ? "SELL" : "BUY",
        occurredOn: new Date(Date.UTC(2026, 0, 2, 0, index)),
      })),
    });

    const response = await post(f, { occurredOn: "2025-12-31T00:00", total: "8101.00" });
    const rows = await prisma.transaction.findMany({ orderBy: [{ occurredOn: "asc" }, { sequence: "asc" }] });

    expect(response.status).toBe(201);
    expect(rows.map(({ balanceQuantity }) => Number(balanceQuantity)).slice(0, 3)).toEqual([1, 2, 3]);
    expect(rows.at(-2)).toMatchObject({ balanceQuantity: BigInt(later + 1), costOfSale: null, profit: null });
    expect(rows.at(-1)?.costOfSale?.toFixed(10)).toBe("101.0000000000");
    expect(rows.at(-1)?.profit?.toFixed(10)).toBe("-1.0000000000");
    expect(await stockOf(f)).toEqual({ quantity: BigInt(later), cost: "808000.00" });
  });

  it("refuses a trade that takes the stock of an asset past the largest exact quantity", async () => {
    const f = await fixture();

    expect((await post(f, { quantity: Number.MAX_SAFE_INTEGER })).status).toBe(201);

    const samePile = await post(f, { quantity: 1 });
    const otherPile = await post(f, { quantity: 1, accountId: f.otherAccountId });

    expect(samePile.status).toBe(422);
    expect(apiErrorSchema.parse(samePile.body).code).toBe("STOCK_LIMIT");
    expect(otherPile.status).toBe(422);
    expect((await f.agent.get("/api/inventory")).status).toBe(200);
    expect(await stockOf(f)).toEqual({ quantity: BigInt(Number.MAX_SAFE_INTEGER), cost: "100.00" });
  });

  it.each([
    { total: "1000000000000.00" },
    { occurredOn: "0000-01-01T00:00" },
    { description: "a\u0000b" },
    { newCustomer: { name: "a\u0000b" } },
  ])("answers 400 for a value the database cannot hold: %j", async (overrides) => {
    const f = await fixture();
    const response = await post(f, overrides);

    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(response.body).code).toBe("VALIDATION_ERROR");
  });

  it("answers a conflict when a referenced record is deleted during the write", async () => {
    const { app } = await ready;
    const f = await fixture();
    const assets = app.get(AssetTransactionsRepository);
    const ensureStock = assets.ensureStock.bind(assets);

    vi.spyOn(assets, "ensureStock").mockImplementationOnce(async (...args) => {
      await app.get(PrismaService).account.delete({ where: { id: f.accountId } });

      return ensureStock(...args);
    });

    const response = await post(f);

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("CONFLICT");
  });

  it("records the full sale, adds a later purchase in full, and replays a backdated buy", async () => {
    const f = await fixture();

    await post(f, { quantity: 3, total: "30.00", occurredOn: "2026-11-01T00:00" });

    const response = await post(f, { type: "SELL", quantity: 5, total: "100.00", occurredOn: "2026-11-10T00:00" });

    expect(response.status).toBe(201);
    const sale = assetTransactionSchema.parse(response.body);

    expect(sale).toMatchObject({ quantity: 5, costOfSale: "30.00", profit: "70.00" });
    expect(await stockOf(f)).toEqual({ quantity: 0n, cost: "0.00" });

    expect((await post(f, { quantity: 10, total: "120.00", occurredOn: "2026-11-11T00:00" })).status).toBe(201);
    expect(await stockOf(f)).toEqual({ quantity: 10n, cost: "120.00" });

    expect((await post(f, { quantity: 2, total: "30.00", occurredOn: "2026-11-02T00:00" })).status).toBe(201);

    const { app } = await ready;
    const row = await app.get(PrismaService).transaction.findUniqueOrThrow({ where: { id: sale.id } });

    expect(row.costOfSale?.toFixed(2)).toBe("60.00");
    expect(row.profit?.toFixed(2)).toBe("40.00");
    expect(await stockOf(f)).toEqual({ quantity: 10n, cost: "120.00" });
  });

  it("moves a sale to another account and rebuilds both stocks", async () => {
    const f = await fixture();

    await post(f, { quantity: 2, total: "200.00" });
    await post(f, { accountId: f.otherAccountId, quantity: 2, total: "400.00" });

    const sale = assetTransactionSchema.parse(
      (await post(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-05T00:00" })).body,
    );
    const response = await f.agent.patch(`/api/transactions/${sale.id}`).send(
      body(f, {
        type: "SELL",
        accountId: f.otherAccountId,
        quantity: 1,
        total: "150.00",
        occurredOn: "2026-11-05T00:00",
      }),
    );

    expect(response.status).toBe(200);
    expect(assetTransactionSchema.parse(response.body)).toMatchObject({ costOfSale: "200.00", profit: "-50.00" });
    expect(await stockOf(f)).toEqual({ quantity: 2n, cost: "200.00" });
    expect(await stockOf(f, f.otherAccountId)).toEqual({ quantity: 1n, cost: "200.00" });
  });

  it("reassigns a sale between named and no-server stock", async () => {
    const f = await fixture();
    await post(f, { quantity: 2, total: "200.00" });
    await post(f, { serverId: undefined, quantity: 2, total: "400.00" });
    const saleInput = { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-05T00:00" };
    const sale = assetTransactionSchema.parse((await post(f, saleInput)).body);

    const moved = await f.agent
      .patch(`/api/transactions/${sale.id}`)
      .send(body(f, { ...saleInput, serverId: undefined }));

    expect(moved.status).toBe(200);
    expect(assetTransactionSchema.parse(moved.body)).toMatchObject({
      serverId: null,
      server: null,
      costOfSale: "200.00",
      profit: "-50.00",
    });
    expect(await stockOf(f)).toEqual({ quantity: 2n, cost: "200.00" });
    expect(await stockOf(f, f.accountId, f.swordId, null)).toEqual({ quantity: 1n, cost: "200.00" });
  });

  it("moves a sale onto an empty pile and restores the pile it left", async () => {
    const f = await fixture();

    await post(f, { quantity: 2, total: "200.00" });

    const sale = assetTransactionSchema.parse(
      (await post(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-05T00:00" })).body,
    );
    const response = await f.agent.patch(`/api/transactions/${sale.id}`).send(
      body(f, {
        type: "SELL",
        accountId: f.otherAccountId,
        quantity: 1,
        total: "150.00",
        occurredOn: "2026-11-05T00:00",
      }),
    );

    expect(response.status).toBe(200);
    expect(assetTransactionSchema.parse(response.body)).toMatchObject({
      accountId: f.otherAccountId,
      costOfSale: "0.00",
      profit: "150.00",
    });
    expect(await stockOf(f)).toEqual({ quantity: 2n, cost: "200.00" });
    expect(await stockOf(f, f.otherAccountId)).toEqual({ quantity: 0n, cost: "0.00" });
  });

  it("applies both concurrent sales of the last unit", async () => {
    const f = await fixture();

    await post(f, { quantity: 1, total: "100.00" });

    const results = await Promise.all([
      post(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-05T00:00" }),
      post(f, { type: "SELL", quantity: 1, total: "160.00", occurredOn: "2026-11-05T00:00" }),
    ]);

    expect(results.map(({ status }) => status).sort()).toEqual([201, 201]);
    expect(results.map(({ body }) => assetTransactionSchema.parse(body).costOfSale).sort()).toEqual(["0.00", "100.00"]);
    expect(await stockOf(f)).toEqual({ quantity: 0n, cost: "0.00" });
  });

  it("replays from where the trade stands when two edits of it overlap", async () => {
    const { app } = await ready;
    const prisma = app.get(PrismaService);
    const f = await fixture();

    await post(f, { quantity: 10, total: "100.00", occurredOn: "2026-11-01T00:00" });

    const sale = assetTransactionSchema.parse(
      (await post(f, { type: "SELL", quantity: 5, total: "80.00", occurredOn: "2026-11-05T00:00" })).body,
    );
    const buy = { quantity: 10, total: "300.00" };
    const moved = assetTransactionSchema.parse((await post(f, { ...buy, occurredOn: "2026-11-10T00:00" })).body);
    const moveTo = (occurredOn: string) =>
      f.agent.patch(`/api/transactions/${moved.id}`).send(body(f, { ...buy, occurredOn }));

    const results = await queueBehindStocks(prisma, [
      () => moveTo("2026-11-02T00:00"),
      () => moveTo("2026-11-15T00:00"),
    ]);
    const row = await prisma.transaction.findUniqueOrThrow({ where: { id: sale.id } });

    expect(results.map(({ status }) => status)).toEqual([200, 200]);
    expect(await stockOf(f)).toEqual({ quantity: 15n, cost: "350.00" });
    expect(row.profit?.toFixed(2)).toBe("30.00");
  });

  it("creates a new asset and customer inline, atomically", async () => {
    const f = await fixture();
    const response = await post(f, {
      assetId: undefined,
      newAsset: { name: "Dragon Defender", categoryId: f.categoryId },
      newCustomer: { name: "Ana", phone: "+5511999990000" },
    });

    expect(response.status).toBe(201);
    expect(assetTransactionSchema.parse(response.body)).toMatchObject({
      asset: { name: "Dragon Defender" },
      customer: { name: "Ana" },
    });
  });

  it("registers a new asset on a sale with zero stock and reuses it when retried", async () => {
    const f = await fixture();
    const key = randomUUID();
    const input = body(f, {
      type: "SELL",
      assetId: undefined,
      newAsset: { name: " Dragon Defender ", categoryId: f.categoryId },
      quantity: 2,
      total: "300.00",
    });

    const sale = await f.agent.post("/api/transactions").set("Idempotency-Key", key).send(input);

    expect(sale.status).toBe(201);

    const created = assetTransactionSchema.parse(sale.body);
    expect(created).toMatchObject({
      type: "SELL",
      asset: { name: "Dragon Defender" },
      costOfSale: "0.00",
      profit: "300.00",
    });
    expect(await stockOf(f, f.accountId, created.assetId)).toEqual({ quantity: 0n, cost: "0.00" });

    const retry = await f.agent.post("/api/transactions").set("Idempotency-Key", key).send(input);

    expect(retry.status).toBe(201);
    expect(retry.body).toEqual(sale.body);
  });

  it("lets only one case-insensitive asset creation win across catalog and inline writes", async () => {
    const f = await fixture();
    const { app } = await ready;
    const prisma = app.get(PrismaService);
    const [catalog, inline] = await Promise.all([
      f.agent.post("/api/assets").send({ gameId: f.gameId, categoryId: f.categoryId, name: "Dragon Defender" }),
      post(f, {
        assetId: undefined,
        newAsset: { name: " dragon defender ", categoryId: f.categoryId },
        newCustomer: { name: "Ana" },
      }),
    ]);

    expect([catalog.status, inline.status].sort()).toEqual([201, 409]);
    const inlineWon = inline.status === 201;
    const loser = inlineWon ? catalog : inline;
    expect(apiErrorSchema.parse(loser.body).code).toBe("DUPLICATE_NAME");

    const assetId = inlineWon ? assetTransactionSchema.parse(inline.body).assetId : assetSchema.parse(catalog.body).id;
    const matching = await prisma.asset.findMany({
      where: { gameId: f.gameId, name: { equals: "Dragon Defender", mode: "insensitive" } },
      select: { id: true },
    });

    expect(matching).toEqual([{ id: assetId }]);
    expect(await prisma.transaction.count()).toBe(Number(inlineWon));
    expect(await prisma.stock.count()).toBe(Number(inlineWon));
    expect(await prisma.customer.count()).toBe(Number(inlineWon));
    expect(await prisma.idempotencyKey.count()).toBe(Number(inlineWon));
  });

  it("identifies an inline asset duplicate and allows retrying with the existing asset", async () => {
    const f = await fixture();
    const key = randomUUID();
    const customer = { name: "Ana" };
    const response = await f.agent
      .post("/api/transactions")
      .set("Idempotency-Key", key)
      .send(
        body(f, { assetId: undefined, newAsset: { name: " sWoRd ", categoryId: f.categoryId }, newCustomer: customer }),
      );
    const { app } = await ready;
    const prisma = app.get(PrismaService);

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body)).toMatchObject({
      code: "DUPLICATE_NAME",
      details: { field: "assetId" },
    });
    expect(await prisma.transaction.count()).toBe(0);
    expect(await prisma.stock.count()).toBe(0);
    expect(await prisma.customer.count()).toBe(0);
    expect(await prisma.idempotencyKey.count()).toBe(0);

    const retry = await f.agent
      .post("/api/transactions")
      .set("Idempotency-Key", key)
      .send(body(f, { newCustomer: customer }));

    expect(retry.status).toBe(201);
    expect(assetTransactionSchema.parse(retry.body)).toMatchObject({ assetId: f.swordId, customer });
  });

  it.each([
    { assetId: undefined, newAsset: { referenceId: "entry" } },
    { newServer: { referenceId: "entry" }, serverId: undefined },
    {
      recordKind: "SERVICE",
      newService: { referenceId: "entry" },
      status: "IN_PROGRESS",
      pricing: "FIXED",
      price: "20.00",
      startedAt: "2026-12-01T10:00",
    },
  ])("answers 400 to a known entry in place of a registered record, creating nothing: %o", async (entry) => {
    const f = await fixture();
    const { app } = await ready;
    const prisma = app.get(PrismaService);
    const count = () =>
      Promise.all([prisma.asset.count(), prisma.server.count(), prisma.service.count(), prisma.transaction.count()]);
    const before = await count();
    const { gameId } = f;
    const trade = "recordKind" in entry ? { gameId, ...entry } : body(f, entry);

    const response = await f.agent.post("/api/transactions").set("Idempotency-Key", randomUUID()).send(trade);

    expect(response.status).toBe(400);
    expect(await count()).toEqual(before);
  });

  it("creates neither inline record when the transaction fails", async () => {
    const f = await fixture();
    const response = await post(f, {
      assetId: undefined,
      serverId: "missing",
      newAsset: { name: "Dragon Defender", categoryId: f.categoryId },
      newCustomer: { name: "Ana" },
    });
    const { app } = await ready;
    const prisma = app.get(PrismaService);

    expect(response.status).toBe(404);
    expect(await prisma.asset.count({ where: { name: "Dragon Defender" } })).toBe(0);
    expect(await prisma.customer.count()).toBe(0);
  });

  it("round-trips a quantity above 2^31", async () => {
    const f = await fixture();
    const response = await post(f, { assetId: f.goldId, serverId: undefined, quantity: 3000000000, total: "100.00" });

    expect(response.status).toBe(201);
    expect(assetTransactionSchema.parse(response.body).quantity).toBe(3000000000);
    expect(await stockOf(f, f.accountId, f.goldId, null)).toEqual({ quantity: 3000000000n, cost: "100.00" });
  });

  it("answers 404 for another user's transaction", async () => {
    const owner = await fixture("owner@mail.com");
    const intruder = await signedUp("intruder@mail.com");
    const created = assetTransactionSchema.parse((await post(owner)).body);
    const payload = body(owner);

    expect(
      (await intruder.patch(`/api/transactions/${created.id}`).send({ ...payload, assetId: owner.swordId })).status,
    ).toBe(404);
    expect((await intruder.delete(`/api/transactions/${created.id}`)).status).toBe(404);
  });

  it("answers 404 for references that belong to another user", async () => {
    const owner = await fixture("owner@mail.com");
    const intruder = await fixture("intruder@mail.com");
    const response = await intruder.agent
      .post("/api/transactions")
      .set("Idempotency-Key", randomUUID())
      .send(body(owner));

    expect(response.status).toBe(404);
    expect(apiErrorSchema.parse(response.body).code).toBe("NOT_FOUND");
  });

  it("rejects a server from another game at its field and one from another user as not found", async () => {
    const f = await fixture();
    const otherGame = await f.agent.post("/api/games").send({ name: "Ragnarok" });
    const otherServer = await f.agent.post("/api/servers").send({ gameId: otherGame.body.id, name: "Chaos" });
    const foreign = await fixture("other@mail.com");
    const wrongGame = await post(f, { serverId: otherServer.body.id });
    const wrongUser = await post(f, { serverId: foreign.serverId });

    expect(wrongGame.status).toBe(422);
    expect(wrongGame.body).toMatchObject({ code: "INVALID_REFERENCE", details: { field: "serverId" } });
    expect(wrongUser.status).toBe(404);
  });

  it("protects catalog records that now have transactions", async () => {
    const f = await fixture();

    await post(f);

    for (const path of [`assets/${f.swordId}`, `accounts/${f.accountId}`, `servers/${f.serverId}`]) {
      const response = await f.agent.delete(`/api/${path}`);

      expect(response.status).toBe(409);
      expect(apiErrorSchema.parse(response.body).code).toBe("IN_USE");
    }
  });
});
