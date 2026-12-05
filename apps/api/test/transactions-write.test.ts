import { randomUUID } from "node:crypto";

import { apiErrorSchema, assetSchema, categorySchema, gameSchema, transactionSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { PrismaService } from "../src/shared/prisma/prisma.service.js";
import { resetDatabase } from "./support/db.js";
import { newAgent, type TestAgent, testApp } from "./support/http.js";

type Fixture = {
  agent: TestAgent;
  gameId: string;
  accountId: string;
  otherAccountId: string;
  worldId: string;
  swordId: string;
  goldId: string;
  categoryId: string;
};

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

  async function signedUp(email = "player@mail.com"): Promise<TestAgent> {
    const { app } = await ready;
    const agent = newAgent(app);

    expect(
      (await agent.post("/api/auth/sign-up/email").send({ email, password: "correct-horse-battery" })).status,
    ).toBe(200);

    return agent;
  }

  async function fixture(email?: string): Promise<Fixture> {
    const agent = await signedUp(email);
    const categories = z.array(categorySchema).parse((await agent.get("/api/categories")).body);
    const categoryId = categories.find(({ name }) => name === "Item")?.id ?? "";
    const game = gameSchema.parse((await agent.post("/api/games").send({ name: "Tibia" })).body);
    const account = (await agent.post("/api/accounts").send({ gameId: game.id, name: "Main" })).body;
    const other = (await agent.post("/api/accounts").send({ gameId: game.id, name: "Alt" })).body;
    const world = (await agent.post("/api/worlds").send({ gameId: game.id, name: "Antica" })).body;
    const sword = assetSchema.parse(
      (await agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Sword" })).body,
    );
    const gold = assetSchema.parse(
      (await agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Gold" })).body,
    );

    await agent.put(`/api/games/${game.id}/currency`).send({ assetId: gold.id });

    return {
      agent,
      gameId: game.id,
      accountId: account.id,
      otherAccountId: other.id,
      worldId: world.id,
      swordId: sword.id,
      goldId: gold.id,
      categoryId,
    };
  }

  function body(f: Fixture, overrides: Record<string, unknown> = {}) {
    return {
      gameId: f.gameId,
      accountId: f.accountId,
      assetId: f.swordId,
      worldId: f.worldId,
      type: "BUY",
      quantity: 1,
      total: "100.00",
      occurredOn: "2026-11-01",
      ...overrides,
    };
  }

  async function post(f: Fixture, overrides: Record<string, unknown> = {}) {
    return f.agent.post("/api/transactions").set("Idempotency-Key", randomUUID()).send(body(f, overrides));
  }

  async function stockOf(f: Fixture, accountId = f.accountId, assetId = f.swordId) {
    const { app } = await ready;
    const stock = await app.get(PrismaService).stock.findFirst({ where: { accountId, assetId } });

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

    await post(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-01" });
    await post(f, { quantity: 1, total: "160.00", occurredOn: "2026-11-02" });
    const sale = await post(f, { type: "SELL", quantity: 1, total: "180.00", occurredOn: "2026-11-03" });

    expect(sale.status).toBe(201);
    expect(transactionSchema.parse(sale.body)).toMatchObject({
      costOfSale: "120.00",
      profit: "60.00",
      unitPrice: "180.00",
    });
    expect(await stockOf(f)).toEqual({ quantity: 2n, cost: "240.00" });
  });

  it("books a currency purchase without a world and refuses one with a world", async () => {
    const f = await fixture();
    const ok = await post(f, { assetId: f.goldId, worldId: undefined, quantity: 3000, total: "100.00" });
    const bad = await post(f, { assetId: f.goldId, quantity: 3000, total: "100.00" });

    expect(ok.status).toBe(201);
    expect(transactionSchema.parse(ok.body)).toMatchObject({ world: null, asset: { isCurrency: true } });
    expect(bad.status).toBe(422);
    expect(apiErrorSchema.parse(bad.body).code).toBe("INVALID_REFERENCE");
  });

  it("refuses an item without a world and leaves stock unchanged", async () => {
    const f = await fixture();
    const before = await snapshot();
    const response = await post(f, { worldId: undefined });

    expect(response.status).toBe(422);
    expect(apiErrorSchema.parse(response.body).code).toBe("INVALID_REFERENCE");
    expect(await snapshot()).toBe(before);
  });

  it("refuses a sale from an account that holds no stock", async () => {
    const f = await fixture();

    await post(f, { quantity: 5, total: "500.00" });

    const response = await post(f, { type: "SELL", accountId: f.otherAccountId, quantity: 1, total: "50.00" });

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("INSUFFICIENT_BALANCE");
  });

  it("refuses deleting a buy that backs a later sale and names the sale", async () => {
    const f = await fixture();
    const buy = transactionSchema.parse((await post(f, { quantity: 2, total: "200.00" })).body);
    const sale = transactionSchema.parse(
      (await post(f, { type: "SELL", quantity: 2, total: "300.00", occurredOn: "2026-11-05" })).body,
    );
    const before = await snapshot();
    const response = await f.agent.delete(`/api/transactions/${buy.id}`);
    const error = apiErrorSchema.parse(response.body);

    expect(response.status).toBe(409);
    expect(error.code).toBe("INSUFFICIENT_BALANCE");
    expect(error.details).toMatchObject({
      transactionId: sale.id,
      occurredOn: "2026-11-05",
      available: 0,
      requested: 2,
    });
    expect(await snapshot()).toBe(before);
  });

  it("deletes a transaction and rebuilds the stock", async () => {
    const f = await fixture();
    const first = transactionSchema.parse((await post(f, { quantity: 1, total: "100.00" })).body);

    await post(f, { quantity: 1, total: "300.00", occurredOn: "2026-11-02" });

    expect((await f.agent.delete(`/api/transactions/${first.id}`)).status).toBe(204);
    expect(await stockOf(f)).toEqual({ quantity: 1n, cost: "300.00" });
  });

  it("recalculates a later sale when a buy is inserted retroactively", async () => {
    const f = await fixture();

    await post(f, { quantity: 1, total: "100.00", occurredOn: "2026-11-01" });

    const sale = transactionSchema.parse(
      (await post(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-10" })).body,
    );

    expect(sale.costOfSale).toBe("100.00");

    await post(f, { quantity: 1, total: "50.00", occurredOn: "2026-10-01" });

    const { app } = await ready;
    const row = await app.get(PrismaService).transaction.findUniqueOrThrow({ where: { id: sale.id } });

    expect(row.costOfSale?.toFixed(2)).toBe("75.00");
    expect(row.profit?.toFixed(2)).toBe("75.00");
    expect(await stockOf(f)).toEqual({ quantity: 1n, cost: "75.00" });
  });

  it("moves a sale to another account and rebuilds both stocks", async () => {
    const f = await fixture();

    await post(f, { quantity: 2, total: "200.00" });
    await post(f, { accountId: f.otherAccountId, quantity: 2, total: "400.00" });

    const sale = transactionSchema.parse(
      (await post(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-05" })).body,
    );
    const response = await f.agent
      .patch(`/api/transactions/${sale.id}`)
      .send(
        body(f, { type: "SELL", accountId: f.otherAccountId, quantity: 1, total: "150.00", occurredOn: "2026-11-05" }),
      );

    expect(response.status).toBe(200);
    expect(transactionSchema.parse(response.body)).toMatchObject({ costOfSale: "200.00", profit: "-50.00" });
    expect(await stockOf(f)).toEqual({ quantity: 2n, cost: "200.00" });
    expect(await stockOf(f, f.otherAccountId)).toEqual({ quantity: 1n, cost: "200.00" });
  });

  it("refuses moving a sale to a stock that cannot cover it and changes nothing", async () => {
    const f = await fixture();

    await post(f, { quantity: 2, total: "200.00" });

    const sale = transactionSchema.parse(
      (await post(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-05" })).body,
    );
    const before = await snapshot();
    const response = await f.agent
      .patch(`/api/transactions/${sale.id}`)
      .send(
        body(f, { type: "SELL", accountId: f.otherAccountId, quantity: 1, total: "150.00", occurredOn: "2026-11-05" }),
      );

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).details).toMatchObject({ transactionId: sale.id });
    expect(await snapshot()).toBe(before);
  });

  it("allows only one of two concurrent sales of the last unit", async () => {
    const f = await fixture();

    await post(f, { quantity: 1, total: "100.00" });

    const results = await Promise.all([
      post(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-05" }),
      post(f, { type: "SELL", quantity: 1, total: "160.00", occurredOn: "2026-11-05" }),
    ]);

    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await stockOf(f)).toEqual({ quantity: 0n, cost: "0.00" });
  });

  it("creates a new asset and customer inline, atomically", async () => {
    const f = await fixture();
    const response = await post(f, {
      assetId: undefined,
      newAsset: { name: "Dragon Shield", categoryId: f.categoryId },
      newCustomer: { name: "Ana", phone: "123" },
    });

    expect(response.status).toBe(201);
    expect(transactionSchema.parse(response.body)).toMatchObject({
      asset: { name: "Dragon Shield" },
      customer: { name: "Ana" },
    });
  });

  it("creates neither inline record when the transaction fails", async () => {
    const f = await fixture();
    const response = await post(f, {
      assetId: undefined,
      worldId: undefined,
      newAsset: { name: "Dragon Shield", categoryId: f.categoryId },
      newCustomer: { name: "Ana" },
    });
    const { app } = await ready;
    const prisma = app.get(PrismaService);

    expect(response.status).toBe(422);
    expect(await prisma.asset.count({ where: { name: "Dragon Shield" } })).toBe(0);
    expect(await prisma.customer.count()).toBe(0);
  });

  it("round-trips a quantity above 2^31", async () => {
    const f = await fixture();
    const response = await post(f, { assetId: f.goldId, worldId: undefined, quantity: 3000000000, total: "100.00" });

    expect(response.status).toBe(201);
    expect(transactionSchema.parse(response.body).quantity).toBe(3000000000);
    expect(await stockOf(f, f.accountId, f.goldId)).toEqual({ quantity: 3000000000n, cost: "100.00" });
  });

  it("answers 404 for another user's transaction", async () => {
    const owner = await fixture("owner@mail.com");
    const intruder = await signedUp("intruder@mail.com");
    const created = transactionSchema.parse((await post(owner)).body);
    const payload = body(owner);

    expect(
      (await intruder.patch(`/api/transactions/${created.id}`).send({ ...payload, assetId: owner.swordId })).status,
    ).toBe(404);
    expect((await intruder.delete(`/api/transactions/${created.id}`)).status).toBe(404);
  });

  it("refuses references that belong to another game or user", async () => {
    const owner = await fixture("owner@mail.com");
    const intruder = await fixture("intruder@mail.com");
    const response = await intruder.agent
      .post("/api/transactions")
      .set("Idempotency-Key", randomUUID())
      .send(body(owner));

    expect(response.status).toBe(422);
    expect(apiErrorSchema.parse(response.body).code).toBe("INVALID_REFERENCE");
  });

  it("protects catalog records that now have transactions", async () => {
    const f = await fixture();

    await post(f);

    for (const path of [`assets/${f.swordId}`, `accounts/${f.accountId}`, `worlds/${f.worldId}`]) {
      const response = await f.agent.delete(`/api/${path}`);

      expect(response.status).toBe(409);
      expect(apiErrorSchema.parse(response.body).code).toBe("IN_USE");
    }
  });

  it("protects a customer with transactions and blocks currency changes on used assets", async () => {
    const f = await fixture();
    const created = transactionSchema.parse((await post(f, { newCustomer: { name: "Ana" } })).body);
    const customerId = created.customerId ?? "";
    const swap = await f.agent.put(`/api/games/${f.gameId}/currency`).send({ assetId: f.swordId });

    expect((await f.agent.delete(`/api/customers/${customerId}`)).status).toBe(409);
    expect(swap.status).toBe(409);
    expect(apiErrorSchema.parse(swap.body).code).toBe("IN_USE");
  });
});
