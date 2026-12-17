import { randomUUID } from "node:crypto";

import { apiErrorSchema, assetTransactionSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import { createLedgerFixture, transactionBody } from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../prisma/prisma.service.js";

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
    const f = await createLedgerFixture(app);
    const post = (key: string | undefined, overrides: Record<string, unknown> = {}) => {
      const request = f.agent.post("/api/transactions");

      return (key ? request.set("Idempotency-Key", key) : request).send(
        transactionBody(f, { quantity: 2, total: "200.00", ...overrides }),
      );
    };

    return { post, prisma: app.get(PrismaService) };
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
    const first = await post(key, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-02T00:00" });
    const second = await post(key, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-02T00:00" });

    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(assetTransactionSchema.parse(second.body).profit).toBe("50.00");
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

  it("refuses a key reused for the no-server pile", async () => {
    const { post, prisma } = await fixture();
    const key = randomUUID();

    expect((await post(key)).status).toBe(201);
    const response = await post(key, { serverId: undefined });

    expect(response.status).toBe(422);
    expect(apiErrorSchema.parse(response.body).code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(await prisma.transaction.count()).toBe(1);
    expect(await prisma.stock.count()).toBe(1);
    expect((await prisma.stock.findFirstOrThrow()).quantity).toBe(2n);
  });

  it("processes a key again when its first attempt failed", async () => {
    const { post, prisma } = await fixture();
    const key = randomUUID();

    expect((await post(key, { accountId: randomUUID() })).status).toBe(422);
    expect(await prisma.idempotencyKey.count()).toBe(0);
    expect((await post(key)).status).toBe(201);
    expect(await prisma.transaction.count()).toBe(1);
  });
});
