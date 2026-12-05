import {
  apiErrorSchema,
  balanceSchema,
  suggestionSchema,
  transactionPageSchema,
  transactionSchema,
} from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { PrismaService } from "../src/shared/prisma/prisma.service.js";
import { resetDatabase } from "./support/db.js";
import { testApp } from "./support/http.js";
import { createLedgerFixture, type LedgerFixture, postTransaction, signUp } from "./support/ledger-fixture.js";

describe("transactions read path", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  const fixture = async (email?: string) => createLedgerFixture((await ready).app, email);

  async function list(f: LedgerFixture, query = "") {
    const response = await f.agent.get(`/api/transactions${query}`);

    expect(response.status).toBe(200);

    return transactionPageSchema.parse(response.body);
  }

  async function seed(f: LedgerFixture) {
    await postTransaction(f, { quantity: 10, total: "1000.00", occurredOn: "2026-11-01", description: "first batch" });
    await postTransaction(f, {
      assetId: f.goldId,
      worldId: undefined,
      quantity: 3000,
      total: "100.00",
      occurredOn: "2026-11-02",
    });
    await postTransaction(f, {
      type: "SELL",
      quantity: 2,
      total: "300.00",
      occurredOn: "2026-11-30",
      newCustomer: { name: "Ana Souza" },
    });
    await postTransaction(f, { accountId: f.otherAccountId, quantity: 1, total: "90.00", occurredOn: "2026-11-30" });
  }

  it("lists newest first with pagination metadata", async () => {
    const f = await fixture();

    await seed(f);

    const page = await list(f);

    expect(page).toMatchObject({ page: 1, pageSize: 25, total: 4 });
    expect(page.items.map(({ occurredOn }) => occurredOn)).toEqual([
      "2026-11-30",
      "2026-11-30",
      "2026-11-02",
      "2026-11-01",
    ]);
    expect(page.items[0]?.account.id).toBe(f.otherAccountId);

    const second = await list(f, "?pageSize=3&page=2");

    expect(second.items).toHaveLength(1);
    expect(second).toMatchObject({ page: 2, pageSize: 3, total: 4 });
  });

  it("narrows by each filter", async () => {
    const f = await fixture();

    await seed(f);

    const customer = (await list(f, "?q=ana")).items[0]?.customerId ?? "";

    expect((await list(f, `?accountId=${f.otherAccountId}`)).total).toBe(1);
    expect((await list(f, `?assetId=${f.goldId}`)).total).toBe(1);
    expect((await list(f, `?categoryId=${f.categoryId}`)).total).toBe(4);
    expect((await list(f, `?customerId=${customer}`)).total).toBe(1);
    expect((await list(f, `?gameId=${f.gameId}`)).total).toBe(4);
    expect((await list(f, "?gameId=unknown")).total).toBe(0);
  });

  it("excludes currency for a specific world and includes it otherwise", async () => {
    const f = await fixture();

    await seed(f);

    const inWorld = await list(f, `?worldId=${f.worldId}`);

    expect(inWorld.total).toBe(3);
    expect(inWorld.items.every(({ asset }) => !asset.isCurrency)).toBe(true);
    expect((await list(f)).items.some(({ asset }) => asset.isCurrency)).toBe(true);
  });

  it("searches asset, customer, and description case-insensitively", async () => {
    const f = await fixture();

    await seed(f);

    expect((await list(f, "?q=GOLD")).total).toBe(1);
    expect((await list(f, "?q=souza")).total).toBe(1);
    expect((await list(f, "?q=FIRST%20BATCH")).total).toBe(1);
    expect((await list(f, "?q=nothing")).total).toBe(0);
  });

  it("treats from and to as inclusive", async () => {
    const f = await fixture();

    await seed(f);

    expect((await list(f, "?from=2026-11-02&to=2026-11-30")).total).toBe(3);
    expect((await list(f, "?from=2026-11-30")).total).toBe(2);
    expect((await list(f, "?to=2026-11-01")).total).toBe(1);
  });

  it.each(["America/Sao_Paulo", "UTC"])("keeps date-only matching under TZ=%s", async (zone) => {
    const f = await fixture();
    const previous = process.env.TZ;

    await seed(f);
    process.env.TZ = zone;

    try {
      const page = await list(f, "?from=2026-11-30&to=2026-11-30");

      expect(page.total).toBe(2);
      expect(page.items.every(({ occurredOn }) => occurredOn === "2026-11-30")).toBe(true);
    } finally {
      process.env.TZ = previous;
    }
  });

  it("rejects an oversized page and an inverted period", async () => {
    const f = await fixture();

    for (const query of ["?pageSize=101", "?from=2026-11-30&to=2026-11-01", "?page=0"]) {
      const response = await f.agent.get(`/api/transactions${query}`);

      expect(response.status).toBe(400);
      expect(apiErrorSchema.parse(response.body).code).toBe("VALIDATION_ERROR");
    }
  });

  it("gets one transaction and hides another user's", async () => {
    const f = await fixture("owner@mail.com");
    const intruder = await signUp((await ready).app, "intruder@mail.com");
    const created = transactionSchema.parse((await postTransaction(f)).body);

    expect(transactionSchema.parse((await f.agent.get(`/api/transactions/${created.id}`)).body).id).toBe(created.id);
    expect((await intruder.get(`/api/transactions/${created.id}`)).status).toBe(404);
    expect(transactionPageSchema.parse((await intruder.get("/api/transactions")).body).total).toBe(0);
  });

  it("suggests the last created transaction and ignores edits", async () => {
    const f = await fixture();

    expect(suggestionSchema.parse((await f.agent.get("/api/transactions/suggestion")).body)).toBeNull();

    await postTransaction(f);
    const last = transactionSchema.parse(
      (await postTransaction(f, { assetId: f.goldId, worldId: undefined, accountId: f.otherAccountId })).body,
    );

    expect(suggestionSchema.parse((await f.agent.get("/api/transactions/suggestion")).body)).toEqual({
      gameId: f.gameId,
      accountId: f.otherAccountId,
      worldId: null,
    });

    const first = (await list(f)).items.find(({ id }) => id !== last.id);

    await f.agent.patch(`/api/transactions/${first?.id}`).send({
      gameId: f.gameId,
      accountId: f.accountId,
      assetId: f.swordId,
      worldId: f.worldId,
      type: "BUY",
      quantity: 1,
      total: "120.00",
      occurredOn: "2026-11-01",
    });

    expect(suggestionSchema.parse((await f.agent.get("/api/transactions/suggestion")).body)?.accountId).toBe(
      f.otherAccountId,
    );
  });

  it("reports the stock balance", async () => {
    const f = await fixture();
    const query = `accountId=${f.accountId}&assetId=${f.swordId}&worldId=${f.worldId}`;

    expect(balanceSchema.parse((await f.agent.get(`/api/stocks/balance?${query}`)).body)).toEqual({
      quantity: 0,
      cost: "0.00",
      averageCost: null,
    });

    await postTransaction(f, { quantity: 2, total: "200.00" });

    expect(balanceSchema.parse((await f.agent.get(`/api/stocks/balance?${query}`)).body)).toEqual({
      quantity: 2,
      cost: "200.00",
      averageCost: "100.00",
    });
  });

  it("reports a currency balance without a world", async () => {
    const f = await fixture();

    await postTransaction(f, { assetId: f.goldId, worldId: undefined, quantity: 3000, total: "100.00" });

    const response = await f.agent.get(`/api/stocks/balance?accountId=${f.accountId}&assetId=${f.goldId}`);

    expect(balanceSchema.parse(response.body)).toEqual({ quantity: 3000, cost: "100.00", averageCost: "0.03" });
  });
});
