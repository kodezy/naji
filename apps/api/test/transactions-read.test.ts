import {
  accountSchema,
  apiErrorSchema,
  assetSchema,
  balanceSchema,
  gameSchema,
  inventoryAssetSchema,
  MAX_FILTER_IDS,
  serverSchema,
  suggestionSchema,
  totalsSchema,
  transactionLocationSchema,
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
    await postTransaction(f, {
      quantity: 10,
      total: "1000.00",
      occurredOn: "2026-11-01T00:00",
      description: "first batch",
    });
    await postTransaction(f, {
      assetId: f.goldId,
      serverId: undefined,
      quantity: 3000,
      total: "100.00",
      occurredOn: "2026-11-02T00:00",
    });
    await postTransaction(f, {
      type: "SELL",
      quantity: 2,
      total: "300.00",
      occurredOn: "2026-11-30T00:00",
      newCustomer: { name: "Ana Souza" },
    });
    await postTransaction(f, {
      accountId: f.otherAccountId,
      quantity: 1,
      total: "90.00",
      occurredOn: "2026-11-30T00:00",
    });
  }

  it("lists newest first with pagination metadata", async () => {
    const f = await fixture();

    await seed(f);

    const page = await list(f);

    expect(page).toMatchObject({ page: 1, pageSize: 25, total: 4 });
    expect(page.items.map(({ occurredOn }) => occurredOn)).toEqual([
      "2026-11-30T00:00",
      "2026-11-30T00:00",
      "2026-11-02T00:00",
      "2026-11-01T00:00",
    ]);
    expect(page.items[0]?.account?.id).toBe(f.otherAccountId);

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
    expect((await list(f, `?categoryId=${f.categoryId}`)).total).toBe(3);
    expect((await list(f, `?customerId=${customer}`)).total).toBe(1);
    expect((await list(f, `?gameId=${f.gameId}`)).total).toBe(4);
    expect((await list(f, "?gameId=unknown")).total).toBe(0);
  });

  it("excludes a transaction with no server from a specific server filter", async () => {
    const f = await fixture();

    await seed(f);

    const inServer = await list(f, `?serverId=${f.serverId}`);

    expect(inServer.total).toBe(3);
    expect(inServer.items.every(({ asset }) => asset.name !== "Gold")).toBe(true);
    expect((await list(f)).items.some(({ asset }) => asset.name === "Gold")).toBe(true);
  });

  it("combines server choices with account across transactions, performance, and inventory", async () => {
    const f = await fixture();
    await seed(f);
    const created = await f.agent.post("/api/servers").send({ gameId: f.gameId, name: "Secura" });
    const secura = serverSchema.parse(created.body);
    expect((await postTransaction(f, { serverId: secura.id, quantity: 2, total: "360.00" })).status).toBe(201);

    const servers = `serverId=${f.serverId},${secura.id}`;
    const selected = `accountId=${f.accountId}&${servers}`;
    const period = "from=2026-11-01&to=2026-11-30";
    expect((await list(f, `?${servers}`)).total).toBe(4);
    expect((await list(f, `?${selected}`)).items.map(({ serverId }) => serverId).sort()).toEqual(
      [f.serverId, f.serverId, secura.id].sort(),
    );
    expect((await list(f, `?accountId=${f.accountId}`)).items.some(({ serverId }) => serverId === null)).toBe(true);

    const summary = await f.agent.get(`/api/performance/summary?${period}&${selected}`);
    expect(totalsSchema.parse(summary.body)).toEqual({
      totalPurchases: "1360.00",
      totalSales: "300.00",
      realizedProfit: "100.00",
      transactions: 3,
    });
    const unfilteredSummary = await f.agent.get(`/api/performance/summary?${period}&accountId=${f.accountId}`);
    expect(totalsSchema.parse(unfilteredSummary.body).totalPurchases).toBe("1460.00");

    const report = await f.agent.get(`/api/inventory?${selected}`);
    expect(inventoryAssetSchema.array().parse(report.body)).toMatchObject([
      {
        assetId: f.swordId,
        quantity: 10,
        cost: "1160.0000000000",
        averageCost: "116.00",
        stocks: [
          { serverId: f.serverId, server: "Antica", quantity: 8, cost: "800.00" },
          { serverId: secura.id, server: "Secura", quantity: 2, cost: "360.00" },
        ],
      },
    ]);
    const unfilteredReport = await f.agent.get(`/api/inventory?accountId=${f.accountId}`);
    expect(inventoryAssetSchema.array().parse(unfilteredReport.body)).toContainEqual(
      expect.objectContaining({
        assetId: f.goldId,
        stocks: [expect.objectContaining({ serverId: null, server: null, quantity: 3000, cost: "100.00" })],
      }),
    );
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
      expect(page.items.every(({ occurredOn }) => occurredOn === "2026-11-30T00:00")).toBe(true);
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

  it("filters by several ids of one filter as a union, combined with other filters", async () => {
    const f = await fixture();

    await seed(f);

    const both = await list(f, `?accountId=${f.accountId},${f.otherAccountId}`);
    const one = await list(f, `?accountId=${f.otherAccountId}`);
    const assets = await list(f, `?assetId=${f.swordId},${f.goldId}&accountId=${f.otherAccountId}`);

    expect(both.total).toBe(4);
    expect(one.total).toBe(1);
    expect(assets.total).toBe(1);
    expect((await list(f, `?accountId=${f.accountId}`)).total).toBe(3);
    expect((await f.agent.get(`/api/transactions?gameId=`)).status).toBe(400);
  });

  describe("sorting", () => {
    it.each([
      ["total", "asc", ["90.00", "100.00", "300.00", "1000.00"]],
      ["total", "desc", ["1000.00", "300.00", "100.00", "90.00"]],
      ["quantity", "asc", [1, 2, 10, 3000]],
      ["quantity", "desc", [3000, 10, 2, 1]],
      ["unitPrice", "asc", ["0.03", "90.00", "100.00", "150.00"]],
      ["unitPrice", "desc", ["150.00", "100.00", "90.00", "0.03"]],
    ] as const)("orders by %s %s", async (sort, order, expected) => {
      const f = await fixture();

      await seed(f);

      const page = await list(f, `?sort=${sort}&order=${order}`);

      expect(page.items.map((item) => item[sort])).toEqual(expected);
    });

    it("orders by type and by asset name", async () => {
      const f = await fixture();

      await seed(f);

      const byType = await list(f, "?sort=type&order=asc");

      expect(byType.items.map(({ type }) => type)).toEqual(["BUY", "BUY", "BUY", "SELL"]);

      const byAsset = await list(f, "?sort=asset&order=asc");

      expect(byAsset.items[0]?.asset.name).toBe("Gold");
      expect(byAsset.items.at(-1)?.asset.name).toBe("Sword");

      const byAssetDesc = await list(f, "?sort=asset&order=desc");

      expect(byAssetDesc.items[0]?.asset.name).toBe("Sword");
    });

    it.each(["asc", "desc"])("keeps rows without a customer or profit last when %s", async (order) => {
      const f = await fixture();

      await seed(f);

      const byCustomer = await list(f, `?sort=customer&order=${order}`);

      expect(byCustomer.items[0]?.customer?.name).toBe("Ana Souza");
      expect(byCustomer.items.slice(1).every(({ customer }) => customer === null)).toBe(true);

      const byProfit = await list(f, `?sort=profit&order=${order}`);

      expect(byProfit.items[0]?.type).toBe("SELL");
      expect(byProfit.items.slice(1).every(({ profit }) => profit === null)).toBe(true);
    });

    it("pages a customer sort across the customer boundary", async () => {
      const f = await fixture();

      await seed(f);
      await postTransaction(f, {
        type: "SELL",
        quantity: 1,
        total: "50.00",
        occurredOn: "2026-11-30T00:00",
        newCustomer: { name: "Bruno" },
      });

      const names = async (order: string) => {
        const collected = [];

        for (const page of [1, 2, 3]) {
          collected.push(
            ...(await list(f, `?sort=customer&order=${order}&pageSize=2&page=${page}`)).items.map(
              ({ customer }) => customer?.name ?? null,
            ),
          );
        }

        return collected;
      };

      expect(await names("asc")).toEqual(["Ana Souza", "Bruno", null, null, null]);
      expect(await names("desc")).toEqual(["Bruno", "Ana Souza", null, null, null]);
      expect((await list(f, "?sort=customer&pageSize=2&page=2")).total).toBe(5);
    });

    it("keeps pages stable when many rows tie", async () => {
      const f = await fixture();

      await seed(f);

      const whole = await list(f, "?sort=type&order=asc&pageSize=100");
      const paged = [];

      for (const page of [1, 2, 3, 4]) {
        paged.push(...(await list(f, `?sort=type&order=asc&pageSize=1&page=${page}`)).items);
      }

      expect(paged.map(({ id }) => id)).toEqual(whole.items.map(({ id }) => id));
      expect(new Set(paged.map(({ id }) => id)).size).toBe(4);
    });

    it("sorts and locates filtered catalog names across games and pages", async () => {
      const f = await fixture();
      const other = await fixture("catalog-other@mail.com");
      const { id: gameId } = gameSchema.parse((await f.agent.post("/api/games").send({ name: "Ragnarok" })).body);
      const { id: categoryId } = (await f.agent.get(`/api/categories?gameId=${gameId}`)).body[0];
      const asset = assetSchema.parse(
        (await f.agent.post("/api/assets").send({ name: "Sword", gameId, categoryId })).body,
      );
      const account = accountSchema.parse((await f.agent.post("/api/accounts").send({ name: "Main", gameId })).body);
      const server = serverSchema.parse((await f.agent.post("/api/servers").send({ name: "Antica", gameId })).body);
      const secura = serverSchema.parse(
        (await f.agent.post("/api/servers").send({ name: "Secura", gameId: f.gameId })).body,
      );
      const matching = { occurredOn: "2026-11-15T00:00", description: "Catalog match" };

      async function create(overrides: Record<string, unknown>) {
        const result = await postTransaction(f, { ...matching, ...overrides });

        expect(result.status).toBe(201);
        return transactionSchema.parse(result.body).id;
      }

      const tibiaMain = await create({});
      const ragnarokMain = await create({ gameId, assetId: asset.id, accountId: account.id, serverId: server.id });
      const tibiaAlt = await create({ accountId: f.otherAccountId, serverId: secura.id });
      const missingOlder = await create({ accountId: undefined, serverId: undefined, occurredOn: "2026-11-14T00:00" });
      const missingNewer = await create({ accountId: undefined, serverId: undefined });
      await create({ description: "Excluded by search" });
      const foreign = transactionSchema.parse((await postTransaction(other, matching)).body);

      for (const [sort, order, expected] of [
        ["game", "asc", [ragnarokMain, missingNewer, tibiaAlt, tibiaMain, missingOlder]],
        ["game", "desc", [missingNewer, tibiaAlt, tibiaMain, missingOlder, ragnarokMain]],
        ["account", "asc", [tibiaAlt, ragnarokMain, tibiaMain, missingNewer, missingOlder]],
        ["account", "desc", [ragnarokMain, tibiaMain, tibiaAlt, missingNewer, missingOlder]],
        ["server", "asc", [ragnarokMain, tibiaMain, tibiaAlt, missingNewer, missingOlder]],
        ["server", "desc", [tibiaAlt, ragnarokMain, tibiaMain, missingNewer, missingOlder]],
      ] as const) {
        const query = `?sort=${sort}&order=${order}&q=Catalog&from=2026-11-14&to=2026-11-15&pageSize=2`;

        for (const page of [1, 2, 3]) {
          const result = await list(f, `${query}&page=${page}`);

          expect(result.total).toBe(expected.length);
          expect(result.items.map(({ id }) => id)).toEqual(expected.slice((page - 1) * 2, page * 2));

          for (const { id } of result.items) {
            const location = await f.agent.get(`/api/transactions/${id}/location${query}`);

            expect(location.status).toBe(200);
            expect(transactionLocationSchema.parse(location.body)).toEqual({ page });
          }
        }

        expect((await f.agent.get(`/api/transactions/${foreign.id}/location${query}`)).status).toBe(404);
      }

      const defaultOrder = await list(f, "?sort=account&q=Catalog");
      expect(defaultOrder.items.map(({ id }) => id)).toEqual([
        ragnarokMain,
        tibiaMain,
        tibiaAlt,
        missingNewer,
        missingOlder,
      ]);
    });

    it("keeps the default newest first order and rejects an unknown sort", async () => {
      const f = await fixture();

      await seed(f);

      const page = await list(f, "?order=desc");

      expect(page.items.map(({ occurredOn }) => occurredOn)[0]).toBe("2026-11-30T00:00");

      const response = await f.agent.get("/api/transactions?sort=unknown");

      expect(response.status).toBe(400);
      expect(apiErrorSchema.parse(response.body).code).toBe("VALIDATION_ERROR");
    });
  });

  it("gets one transaction and hides another user's", async () => {
    const f = await fixture("owner@mail.com");
    const intruder = await signUp((await ready).app, "intruder@mail.com");
    const created = transactionSchema.parse((await postTransaction(f)).body);

    expect(transactionSchema.parse((await f.agent.get(`/api/transactions/${created.id}`)).body).id).toBe(created.id);
    expect((await intruder.get(`/api/transactions/${created.id}`)).status).toBe(404);
    expect(transactionPageSchema.parse((await intruder.get("/api/transactions")).body).total).toBe(0);
  });

  it("locates a transaction according to the current sort, filters, and page size", async () => {
    const f = await fixture();

    await seed(f);
    await postTransaction(f, { total: "90.00", occurredOn: "2026-11-30T00:00" });

    for (const sort of ["occurredOn", "type", "asset", "customer", "quantity", "unitPrice", "total", "profit"]) {
      for (const order of ["asc", "desc"]) {
        const query = `gameId=${f.gameId}&assetId=${f.swordId},${f.goldId}&from=2026-11-02&sort=${sort}&order=${order}`;
        const { items } = await list(f, `?${query}`);

        for (const [index, { id }] of items.entries()) {
          const result = await f.agent.get(`/api/transactions/${id}/location?${query}&pageSize=3`);

          expect(result.status).toBe(200);
          expect(transactionLocationSchema.parse(result.body)).toEqual({ page: Math.floor(index / 3) + 1 });
        }
      }
    }
  });

  it("lists and locates by the full category set from Top categories", async () => {
    const f = await fixture();
    const t = transactionSchema.parse((await postTransaction(f)).body);
    const categories = [...Array.from({ length: MAX_FILTER_IDS }, (_, index) => `other-${index}`), f.categoryId].join(
      ",",
    );
    const query = `?categoryId=${categories}`;

    expect((await list(f, query)).items.map(({ id }) => id)).toEqual([t.id]);
    const result = await f.agent.get(`/api/transactions/${t.id}/location${query}`);

    expect(result.status).toBe(200);
    expect(transactionLocationSchema.parse(result.body)).toEqual({ page: 1 });
  });

  it("returns 404 when the linked transaction is foreign, filtered out, or deleted", async () => {
    const f = await fixture();
    const other = await signUp((await ready).app, "location-other@mail.com");
    const t = transactionSchema.parse((await postTransaction(f, { description: "One shipment" })).body);
    const url = `/api/transactions/${t.id}/location`;

    expect((await other.get(url)).status).toBe(404);
    expect((await f.agent.get(`${url}?q=two`)).status).toBe(404);
    expect((await f.agent.get(`${url}?q=SHIPMENT`)).status).toBe(200);
    expect((await f.agent.get(`${url}?pageSize=101`)).status).toBe(400);
    expect((await f.agent.delete(`/api/transactions/${t.id}`)).status).toBe(204);
    expect((await f.agent.get(url)).status).toBe(404);
  });

  it("suggests the last created transaction and ignores edits", async () => {
    const f = await fixture();

    expect(suggestionSchema.parse((await f.agent.get("/api/transactions/suggestion")).body)).toBeNull();

    await postTransaction(f);
    const last = transactionSchema.parse(
      (await postTransaction(f, { assetId: f.goldId, serverId: undefined, accountId: f.otherAccountId })).body,
    );

    expect(suggestionSchema.parse((await f.agent.get("/api/transactions/suggestion")).body)).toEqual({
      gameId: f.gameId,
      accountId: f.otherAccountId,
      serverId: null,
    });

    const first = (await list(f)).items.find(({ id }) => id !== last.id);

    await f.agent.patch(`/api/transactions/${first?.id}`).send({
      gameId: f.gameId,
      accountId: f.accountId,
      assetId: f.swordId,
      serverId: f.serverId,
      type: "BUY",
      quantity: 1,
      total: "120.00",
      occurredOn: "2026-11-01T00:00",
    });

    expect(suggestionSchema.parse((await f.agent.get("/api/transactions/suggestion")).body)?.accountId).toBe(
      f.otherAccountId,
    );
  });

  it("reports the stock balance", async () => {
    const f = await fixture();
    const query = `accountId=${f.accountId}&assetId=${f.swordId}&serverId=${f.serverId}`;

    expect(balanceSchema.parse((await f.agent.get(`/api/stocks/balance?${query}`)).body)).toEqual({
      quantity: 0,
      cost: "0.00",
      averageCost: null,
      holdings: [],
    });

    await postTransaction(f, { quantity: 2, total: "200.00" });

    expect(balanceSchema.parse((await f.agent.get(`/api/stocks/balance?${query}`)).body)).toEqual({
      quantity: 2,
      cost: "200.00",
      averageCost: "100.00",
      holdings: [holding(f, 2)],
    });
  });

  it("reports a currency balance without a server", async () => {
    const f = await fixture();

    await postTransaction(f, { assetId: f.goldId, serverId: undefined, quantity: 3000, total: "100.00" });

    const response = await f.agent.get(`/api/stocks/balance?accountId=${f.accountId}&assetId=${f.goldId}`);

    expect(balanceSchema.parse(response.body)).toEqual({
      quantity: 3000,
      cost: "100.00",
      averageCost: "0.03",
      holdings: [holding(f, 3000, { serverId: null, serverName: null })],
    });
  });

  it("lists a null account and excludes it from an account filter", async () => {
    const f = await fixture();

    await postTransaction(f, { accountId: undefined, serverId: undefined, quantity: 2, total: "200.00" });
    await postTransaction(f, { quantity: 1, total: "90.00" });

    const all = await list(f);
    const named = await list(f, `?accountId=${f.accountId}`);

    expect(all.total).toBe(2);
    expect(all.items.some(({ accountId }) => accountId === null)).toBe(true);
    expect(all.items.find(({ accountId }) => accountId === null)?.account).toBeNull();
    expect(named.total).toBe(1);
    expect(named.items[0]?.accountId).toBe(f.accountId);
  });

  it("suggests the game without inventing an account", async () => {
    const f = await fixture();

    await postTransaction(f, { accountId: undefined, serverId: f.serverId });

    expect(suggestionSchema.parse((await f.agent.get("/api/transactions/suggestion")).body)).toEqual({
      gameId: f.gameId,
      accountId: null,
      serverId: f.serverId,
    });
  });

  it("reports the null-identity balance when account and server are omitted", async () => {
    const f = await fixture();

    await postTransaction(f, { accountId: undefined, serverId: undefined, quantity: 2, total: "200.00" });
    await postTransaction(f, { quantity: 3, total: "300.00" });

    const none = await f.agent.get(`/api/stocks/balance?assetId=${f.swordId}`);
    const named = await f.agent.get(
      `/api/stocks/balance?accountId=${f.accountId}&assetId=${f.swordId}&serverId=${f.serverId}`,
    );

    expect(balanceSchema.parse(none.body)).toEqual({
      quantity: 2,
      cost: "200.00",
      averageCost: "100.00",
      holdings: expect.arrayContaining([
        holding(f, 2, { accountId: null, accountName: null, serverId: null, serverName: null }),
        holding(f, 3),
      ]),
    });
    expect(balanceSchema.parse(named.body)).toEqual({
      quantity: 3,
      cost: "300.00",
      averageCost: "100.00",
      holdings: expect.arrayContaining([
        holding(f, 2, { accountId: null, accountName: null, serverId: null, serverName: null }),
        holding(f, 3),
      ]),
    });
  });

  it("does not treat a named-account buy as stock without an account", async () => {
    const f = await fixture();

    await postTransaction(f, { quantity: 1, total: "1.23" });

    const none = balanceSchema.parse((await f.agent.get(`/api/stocks/balance?assetId=${f.swordId}`)).body);

    expect(none.quantity).toBe(0);
    expect(none.holdings).toEqual([holding(f, 1)]);
  });
});

function holding(
  f: LedgerFixture,
  quantity: number,
  overrides: Partial<{
    accountId: string | null;
    accountName: string | null;
    serverId: string | null;
    serverName: string | null;
  }> = {},
) {
  return {
    accountId: f.accountId,
    accountName: "Main",
    serverId: f.serverId,
    serverName: "Antica",
    quantity,
    ...overrides,
  };
}
