import { randomUUID } from "node:crypto";

import { apiErrorSchema, assetSchema, categorySchema, gameSchema, transactionSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { PrismaService } from "../src/shared/prisma/prisma.service.js";
import { resetDatabase } from "./support/db.js";
import { newAgent, type TestAgent, testApp } from "./support/http.js";

describe("duplicate protection", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function fixture() {
    const { app } = await ready;
    const agent = newAgent(app);

    await agent.post("/api/auth/sign-up/email").send({ email: "player@mail.com", password: "correct-horse-battery" });

    const categories = z.array(categorySchema).parse((await agent.get("/api/categories")).body);
    const categoryId = categories.find(({ name }) => name === "Item")?.id ?? "";
    const game = gameSchema.parse((await agent.post("/api/games").send({ name: "Tibia" })).body);
    const account = (await agent.post("/api/accounts").send({ gameId: game.id, name: "Main" })).body;
    const world = (await agent.post("/api/worlds").send({ gameId: game.id, name: "Antica" })).body;
    const asset = assetSchema.parse(
      (await agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Sword" })).body,
    );

    const body = (overrides: Record<string, unknown> = {}) => ({
      gameId: game.id,
      accountId: account.id,
      assetId: asset.id,
      worldId: world.id,
      type: "BUY",
      quantity: 2,
      total: "200.00",
      occurredOn: "2026-11-01",
      ...overrides,
    });
    const post = (key: string | undefined, overrides: Record<string, unknown> = {}) => {
      const request = agent.post("/api/transactions");

      return (key ? request.set("Idempotency-Key", key) : request).send(body(overrides));
    };

    return { agent: agent as TestAgent, post, assetId: asset.id, prisma: app.get(PrismaService) };
  }

  it("requires a uuid Idempotency-Key", async () => {
    const { post } = await fixture();

    for (const key of [undefined, "not-a-uuid"]) {
      const response = await post(key);

      expect(response.status).toBe(400);
      expect(apiErrorSchema.parse(response.body).code).toBe("VALIDATION_ERROR");
    }
  });

  it("returns the original result when a buy is resent", async () => {
    const { post, prisma } = await fixture();
    const key = randomUUID();
    const first = await post(key);
    const second = await post(key);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(await prisma.transaction.count()).toBe(1);
    expect((await prisma.stock.findFirstOrThrow()).quantity).toBe(2n);
  });

  it("deducts and counts a resent sale once", async () => {
    const { post, prisma } = await fixture();

    await post(randomUUID(), { quantity: 4, total: "400.00" });

    const key = randomUUID();
    const first = await post(key, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-02" });
    const second = await post(key, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-02" });

    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(transactionSchema.parse(second.body).profit).toBe("50.00");
    expect(await prisma.transaction.count({ where: { type: "SELL" } })).toBe(1);
    expect((await prisma.stock.findFirstOrThrow()).quantity).toBe(3n);
  });

  it("records one transaction for two parallel posts with the same key", async () => {
    const { post, prisma } = await fixture();
    const key = randomUUID();
    const [first, second] = await Promise.all([post(key), post(key)]);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(await prisma.transaction.count()).toBe(1);
    expect((await prisma.stock.findFirstOrThrow()).quantity).toBe(2n);
  });

  it("refuses the same key with a different body", async () => {
    const { post, prisma } = await fixture();
    const key = randomUUID();

    await post(key);

    const response = await post(key, { total: "210.00" });

    expect(response.status).toBe(422);
    expect(apiErrorSchema.parse(response.body).code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(await prisma.transaction.count()).toBe(1);
  });

  it("processes a key again when its first attempt failed", async () => {
    const { post, prisma } = await fixture();
    const key = randomUUID();
    const sale = { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-02" };

    expect((await post(key, sale)).status).toBe(409);
    expect(await prisma.idempotencyKey.count()).toBe(0);

    await post(randomUUID(), { quantity: 1, total: "100.00" });

    expect((await post(key, sale)).status).toBe(201);
    expect(await prisma.transaction.count()).toBe(2);
  });
});
