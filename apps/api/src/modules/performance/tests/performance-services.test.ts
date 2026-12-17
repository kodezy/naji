import { customerSummarySchema, seriesSchema, topCustomerSchema, topGameSchema, totalsSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postService,
  postTransaction,
  serviceBody,
} from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const NOVEMBER = "from=2026-11-01&to=2026-11-30";
const DECEMBER = "from=2026-12-01&to=2026-12-31";
const WHOLE = "from=2026-11-01&to=2026-12-31";

describe("performance with services", () => {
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
    const customer = (await f.agent.post("/api/customers").send({ name: "Ana" })).body.id as string;

    return { f, customer };
  }

  async function get<T>(f: LedgerFixture, path: string, schema: z.ZodType<T>): Promise<T> {
    const response = await f.agent.get(path);

    expect(response.status).toBe(200);

    return schema.parse(response.body);
  }

  const summary = (f: LedgerFixture, query: string) => get(f, `/api/performance/summary?${query}`, totalsSchema);

  const completed = (overrides: Record<string, unknown> = {}) => ({
    status: "COMPLETED",
    startedAt: "2026-11-30T20:00",
    completedAt: "2026-12-01T01:00",
    ...overrides,
  });

  it("counts a service in the month it was completed, not the month it started", async () => {
    const { f } = await setup();

    await postService(f, completed());

    expect(await summary(f, NOVEMBER)).toEqual({
      totalPurchases: "0.00",
      totalSales: "0.00",
      realizedProfit: "0.00",
      transactions: 0,
    });
    expect(await summary(f, DECEMBER)).toEqual({
      totalPurchases: "0.00",
      totalSales: "120.00",
      realizedProfit: "120.00",
      transactions: 1,
    });
  });

  it("ignores work in progress and canceled work", async () => {
    const { f } = await setup();

    await postService(f, { startedAt: "2026-12-02T10:00" });
    await postService(f, { status: "CANCELED", startedAt: "2026-12-03T10:00" });

    expect(await summary(f, DECEMBER)).toMatchObject({ totalSales: "0.00", realizedProfit: "0.00", transactions: 0 });
  });

  it("adds a 120 service to a 100 sale that cost 60 in the summary and the series", async () => {
    const { f } = await setup();

    await postTransaction(f, { quantity: 1, total: "60.00", occurredOn: "2026-12-01T00:00" });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "100.00", occurredOn: "2026-12-01T09:00" });
    await postService(f, completed({ completedAt: "2026-12-01T10:00" }));

    const totals = await summary(f, DECEMBER);
    const series = await get(f, `/api/performance/series?${DECEMBER}&granularity=month`, seriesSchema);
    const [bucket] = series.buckets;

    expect(totals).toEqual({
      totalPurchases: "60.00",
      totalSales: "220.00",
      realizedProfit: "160.00",
      transactions: 3,
    });
    expect(bucket).toMatchObject({
      purchases: "60.00",
      sales: "220.00",
      profit: "160.00",
      margin: "72.73",
      roi: "266.67",
    });
  });

  it("gives a bucket with only a service a full margin and no ROI", async () => {
    const { f } = await setup();

    await postService(f, completed({ completedAt: "2026-12-01T10:00" }));

    const series = await get(f, `/api/performance/series?${DECEMBER}&granularity=month`, seriesSchema);

    expect(series.buckets[0]).toMatchObject({ sales: "120.00", profit: "120.00", margin: "100.00", roi: null });
  });

  it("follows edits, reopening, cancelation and deletion", async () => {
    const { f } = await setup();
    const created = (await postService(f, completed({ completedAt: "2026-12-01T10:00" }))).body;
    const edit = (changes: Record<string, unknown>) =>
      f.agent.patch(`/api/transactions/${created.id}`).send(serviceBody(f, changes));

    expect((await summary(f, DECEMBER)).realizedProfit).toBe("120.00");

    await edit(completed({ completedAt: "2026-12-01T10:00", price: "200.00" }));
    expect((await summary(f, DECEMBER)).realizedProfit).toBe("200.00");

    await edit(completed({ completedAt: "2027-01-01T00:00" }));
    expect((await summary(f, DECEMBER)).transactions).toBe(0);
    expect((await summary(f, "from=2027-01-01&to=2027-01-31")).realizedProfit).toBe("120.00");

    await edit({ status: "IN_PROGRESS" });
    expect((await summary(f, WHOLE)).transactions).toBe(0);

    await edit(completed({ completedAt: "2026-12-05T00:00" }));
    expect((await summary(f, DECEMBER)).realizedProfit).toBe("120.00");

    await edit({ status: "CANCELED" });
    expect((await summary(f, DECEMBER)).realizedProfit).toBe("0.00");

    await edit(completed({ completedAt: "2026-12-05T00:00" }));
    await f.agent.delete(`/api/transactions/${created.id}`);
    expect((await summary(f, WHOLE)).transactions).toBe(0);
  });

  it("ranks customers and games with services and keeps an anonymous service in the totals", async () => {
    const { f, customer } = await setup();
    const bruno = (await f.agent.post("/api/customers").send({ name: "Bruno" })).body.id as string;

    await postTransaction(f, { quantity: 2, total: "100.00", occurredOn: "2026-12-01T00:00" });
    await postTransaction(f, {
      type: "SELL",
      quantity: 1,
      total: "80.00",
      occurredOn: "2026-12-02T00:00",
      customerId: bruno,
    });
    await postService(f, completed({ customerId: customer, price: "90.00" }));
    await postService(f, completed({ price: "40.00" }));

    const customers = await get(f, `/api/performance/top-customers?${DECEMBER}`, z.array(topCustomerSchema));
    const volume = await get(f, `/api/performance/top-customers?${DECEMBER}&metric=volume`, z.array(topCustomerSchema));
    const games = await get(f, `/api/performance/top-games?${DECEMBER}`, z.array(topGameSchema));

    expect(customers.map(({ name, value }) => [name, value])).toEqual([
      ["Ana", "90.00"],
      ["Bruno", "30.00"],
    ]);
    expect(volume.map(({ name, value, transactions }) => [name, value, transactions])).toEqual([
      ["Ana", "90.00", 1],
      ["Bruno", "80.00", 1],
    ]);
    expect(games).toEqual([{ gameId: f.gameId, name: "Tibia", value: "160.00" }]);
    expect(await summary(f, DECEMBER)).toMatchObject({
      totalSales: "210.00",
      realizedProfit: "160.00",
      transactions: 4,
    });
  });

  it("moves a service between customers when it is reassigned", async () => {
    const { f, customer } = await setup();
    const bruno = (await f.agent.post("/api/customers").send({ name: "Bruno" })).body.id as string;
    const created = (await postService(f, completed({ customerId: customer }))).body;
    const owners = async () =>
      (await get(f, `/api/performance/top-customers?${DECEMBER}`, z.array(topCustomerSchema))).map(({ name }) => name);

    expect(await owners()).toEqual(["Ana"]);

    await f.agent.patch(`/api/transactions/${created.id}`).send(serviceBody(f, completed({ customerId: bruno })));
    expect(await owners()).toEqual(["Bruno"]);

    await f.agent.patch(`/api/transactions/${created.id}`).send(serviceBody(f, completed()));
    expect(await owners()).toEqual([]);
  });

  it("keeps asset and category scopes, rankings and filters on trades only", async () => {
    const { f } = await setup();

    await postTransaction(f, { quantity: 2, total: "100.00", occurredOn: "2026-12-01T00:00" });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "80.00", occurredOn: "2026-12-02T00:00" });
    await postService(f, completed());

    const byAsset = await summary(f, `${DECEMBER}&assetId=${f.swordId}`);
    const byCategory = await summary(f, `${DECEMBER}&categoryId=${f.categoryId}`);
    const assets = await f.agent.get(`/api/performance/top-assets?${DECEMBER}`);
    const categories = await f.agent.get(`/api/performance/top-categories?${DECEMBER}&metric=volume`);

    expect(byAsset).toMatchObject({ totalSales: "80.00", transactions: 2 });
    expect(byCategory).toMatchObject({ totalSales: "80.00", transactions: 2 });
    expect(assets.body.map(({ value }: { value: string }) => value)).toEqual(["30.00"]);
    expect(categories.body.map(({ value }: { value: string }) => value)).toEqual(["80.00"]);
  });

  it("applies the account, server and game filters to services and leaves inventory untouched", async () => {
    const { f } = await setup();

    await postTransaction(f, { quantity: 2, total: "100.00", occurredOn: "2026-12-01T00:00" });
    await postService(f, completed({ accountId: f.accountId, serverId: f.serverId }));
    await postService(f, completed({ accountId: f.otherAccountId, price: "50.00" }));

    expect((await summary(f, `${DECEMBER}&accountId=${f.accountId}`)).totalSales).toBe("120.00");
    expect((await summary(f, `${DECEMBER}&serverId=${f.serverId}`)).totalSales).toBe("120.00");
    expect((await summary(f, `${DECEMBER}&gameId=${f.gameId}`)).totalSales).toBe("170.00");

    const stock = await f.agent.get(
      `/api/inventory/balance?assetId=${f.swordId}&accountId=${f.accountId}&serverId=${f.serverId}`,
    );

    expect(stock.body).toMatchObject({ quantity: 2, cost: "100.00" });
  });

  describe("customer summaries", () => {
    it("adds completed services to total sold, profit, count and last date, and lists every status as activity", async () => {
      const { f, customer } = await setup();

      await postTransaction(f, { quantity: 2, total: "100.00", occurredOn: "2026-11-01T00:00", customerId: customer });
      await postTransaction(f, {
        type: "SELL",
        quantity: 1,
        total: "80.00",
        occurredOn: "2026-11-02T00:00",
        customerId: customer,
      });
      await postService(f, completed({ customerId: customer }));
      await postService(f, { customerId: customer, startedAt: "2026-12-10T00:00" });
      await postService(f, { customerId: customer, status: "CANCELED", startedAt: "2026-12-11T00:00" });

      const summaries = z.array(customerSummarySchema).parse((await f.agent.get("/api/customers")).body);
      const november = z
        .array(customerSummarySchema)
        .parse((await f.agent.get("/api/customers?from=2026-11-01&to=2026-11-30")).body);
      const activity = await f.agent.get(`/api/transactions?customerId=${customer}`);

      expect(summaries[0]).toMatchObject({
        totalBought: "100.00",
        totalSold: "200.00",
        realizedProfit: "150.00",
        transactions: 3,
        lastTransactionOn: "2026-12-01T01:00",
      });
      expect(november[0]).toMatchObject({ totalSold: "80.00", transactions: 2, lastTransactionOn: "2026-11-02T00:00" });
      expect(activity.body.total).toBe(5);
    });
  });
});
