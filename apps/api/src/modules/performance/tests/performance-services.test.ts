import {
  customerSummarySchema,
  seriesSchema,
  servicesOverviewSchema,
  topCustomerSchema,
  topGameSchema,
  topServiceCategorySchema,
  topServiceSchema,
  totalsSchema,
} from "@naji/schemas";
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
      balance: "0.00",
    });
    expect(await summary(f, DECEMBER)).toEqual({
      totalPurchases: "0.00",
      totalSales: "120.00",
      realizedProfit: "120.00",
      balance: "120.00",
    });
  });

  it("ignores work in progress and canceled work", async () => {
    const { f } = await setup();

    await postService(f, { startedAt: "2026-12-02T10:00" });
    await postService(f, { status: "CANCELED", startedAt: "2026-12-03T10:00" });

    expect(await summary(f, DECEMBER)).toMatchObject({ totalSales: "0.00", realizedProfit: "0.00" });
  });

  it("adds a 120 service to a 100 sale that cost 60 and keeps ROI on the asset trade", async () => {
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
      balance: "160.00",
    });
    expect(bucket).toMatchObject({
      purchases: "60.00",
      sales: "220.00",
      serviceSales: "120.00",
      profit: "160.00",
      margin: "40.00",
      roi: "66.67",
    });
  });

  it("gives a bucket with only a service no margin and no ROI", async () => {
    const { f } = await setup();

    await postService(f, completed({ completedAt: "2026-12-01T10:00" }));

    const series = await get(f, `/api/performance/series?${DECEMBER}&granularity=month`, seriesSchema);

    expect(series.buckets[0]).toMatchObject({
      sales: "120.00",
      serviceSales: "120.00",
      profit: "120.00",
      margin: null,
      roi: null,
    });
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
    expect((await summary(f, DECEMBER)).totalSales).toBe("0.00");
    expect((await summary(f, "from=2027-01-01&to=2027-01-31")).realizedProfit).toBe("120.00");

    await edit({ status: "IN_PROGRESS" });
    expect((await summary(f, WHOLE)).totalSales).toBe("0.00");

    await edit(completed({ completedAt: "2026-12-05T00:00" }));
    expect((await summary(f, DECEMBER)).realizedProfit).toBe("120.00");

    await edit({ status: "CANCELED" });
    expect((await summary(f, DECEMBER)).realizedProfit).toBe("0.00");

    await edit(completed({ completedAt: "2026-12-05T00:00" }));
    await f.agent.delete(`/api/transactions/${created.id}`);
    expect((await summary(f, WHOLE)).totalSales).toBe("0.00");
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
    const sales = await get(f, `/api/performance/top-customers?${DECEMBER}&metric=sales`, z.array(topCustomerSchema));
    const games = await get(f, `/api/performance/top-games?${DECEMBER}`, z.array(topGameSchema));

    expect(customers.map(({ name, value }) => [name, value])).toEqual([
      ["Ana", "90.00"],
      ["Bruno", "30.00"],
    ]);
    expect(sales.map(({ name, value }) => [name, value])).toEqual([
      ["Ana", "90.00"],
      ["Bruno", "80.00"],
    ]);
    expect(games).toEqual([{ gameId: f.gameId, name: "RuneScape", value: "160.00" }]);
    expect(await summary(f, DECEMBER)).toMatchObject({
      totalSales: "210.00",
      realizedProfit: "160.00",
      balance: "110.00",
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
    const categories = await f.agent.get(`/api/performance/top-categories?${DECEMBER}&metric=sales`);

    expect(byAsset).toMatchObject({ totalSales: "80.00", balance: "-20.00" });
    expect(byCategory).toMatchObject({ totalSales: "80.00", balance: "-20.00" });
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

  it("ranks completed services and their categories by revenue in the period", async () => {
    const { f } = await setup();

    await postService(f, completed({ price: "50.00" }));
    await postService(f, completed({ price: "70.00" }));
    await postService(f, completed({ serviceId: f.barrowsGlovesId, price: "100.00" }));
    await postService(f, { serviceId: f.barrowsGlovesId, price: "900.00", startedAt: "2026-12-02T10:00" });
    await postService(f, completed({ price: "300.00", completedAt: "2026-11-30T23:00" }));

    const services = await get(f, `/api/performance/top-services?${DECEMBER}`, z.array(topServiceSchema));
    const categories = await get(
      f,
      `/api/performance/top-service-categories?${DECEMBER}`,
      z.array(topServiceCategorySchema),
    );

    expect(services).toEqual([
      {
        serviceId: f.nightRunId,
        serviceCategoryId: f.levelId,
        gameId: f.gameId,
        game: "RuneScape",
        name: "Night run",
        category: "Level",
        value: "120.00",
        transactions: 2,
      },
      {
        serviceId: f.barrowsGlovesId,
        serviceCategoryId: f.questId,
        gameId: f.gameId,
        game: "RuneScape",
        name: "Barrows Gloves",
        category: "Quest",
        value: "100.00",
        transactions: 1,
      },
    ]);
    expect(categories).toEqual([
      { name: "Level", value: "120.00", serviceCategoryIds: [f.levelId] },
      { name: "Quest", value: "100.00", serviceCategoryIds: [f.questId] },
    ]);
  });

  it("narrows the summary and service rankings to a service category and leaves assets out", async () => {
    const { f } = await setup();

    await postTransaction(f, { quantity: 1, total: "60.00", occurredOn: "2026-12-01T00:00" });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "100.00", occurredOn: "2026-12-01T09:00" });
    await postService(f, completed());
    await postService(f, completed({ serviceId: f.barrowsGlovesId, price: "80.00" }));

    const scoped = `${DECEMBER}&serviceCategoryId=${f.questId}`;
    const services = await get(f, `/api/performance/top-services?${scoped}`, z.array(topServiceSchema));
    const assets = await f.agent.get(`/api/performance/top-assets?${scoped}`);

    expect(await summary(f, scoped)).toEqual({
      totalPurchases: "0.00",
      totalSales: "80.00",
      realizedProfit: "80.00",
      balance: "80.00",
    });
    expect(services.map(({ name }) => name)).toEqual(["Barrows Gloves"]);
    expect(assets.body).toEqual([]);
  });

  describe("services overview", () => {
    const overview = (f: LedgerFixture, query = "") =>
      get(f, `/api/performance/services-overview?${query}`, servicesOverviewSchema);

    it("counts the work in progress in scope, whatever the period", async () => {
      const { f, customer } = await setup();

      await postService(f, { startedAt: "2025-01-10T10:00", customerId: customer });
      await postService(f, { pricing: "HOURLY", price: "40.00", billableMinutes: 90, startedAt: "2026-12-02T10:00" });
      await postService(f, { serviceId: f.barrowsGlovesId, price: "500.00", accountId: f.otherAccountId });
      await postService(f, { status: "CANCELED", price: "999.00" });
      await postService(f, completed({ price: "999.00" }));

      const inProgress = async (query = "") => (await overview(f, query)).inProgress;

      expect(await inProgress()).toBe(3);
      expect(await inProgress(DECEMBER)).toBe(3);
      expect(await inProgress(`serviceCategoryId=${f.levelId}`)).toBe(2);
      expect(await inProgress(`customerId=${customer}`)).toBe(1);
      expect(await inProgress(`accountId=${f.otherAccountId}`)).toBe(1);
      expect(await inProgress(`assetId=${f.swordId}`)).toBe(0);
    });

    it("counts what was completed and canceled by the history date", async () => {
      const { f } = await setup();

      await postService(f, completed({ startedAt: "2026-12-01T08:00", completedAt: "2026-12-01T10:00" }));
      await postService(f, completed({ startedAt: "2026-12-02T08:00", completedAt: "2026-12-02T14:30" }));
      await postService(f, completed({ startedAt: "2026-11-10T08:00", completedAt: "2026-11-10T09:00" }));
      await postService(f, { status: "CANCELED", startedAt: "2026-12-03T10:00" });
      await postService(f, { status: "CANCELED", startedAt: "2026-11-03T10:00" });
      await postService(f, { startedAt: "2026-12-04T10:00" });

      expect(await overview(f, DECEMBER)).toMatchObject({ completed: 2, canceled: 1 });
      expect(await overview(f, NOVEMBER)).toMatchObject({ completed: 1, canceled: 1 });
      expect(await overview(f)).toMatchObject({ completed: 3, canceled: 2 });
    });

    it("honors the same filters as the list", async () => {
      const { f, customer } = await setup();

      await postService(f, { status: "CANCELED", startedAt: "2026-12-03T10:00", customerId: customer });
      await postService(f, completed({ customerId: customer }));

      expect(await overview(f, `${DECEMBER}&serviceCategoryId=${f.questId}`)).toEqual({
        inProgress: 0,
        completed: 0,
        canceled: 0,
      });
      expect(await overview(f, `${DECEMBER}&customerId=${customer}`)).toMatchObject({ completed: 1, canceled: 1 });
    });

    it("follows the text search of the list by service, category, customer and note", async () => {
      const { f, customer } = await setup();

      await postService(f, { customerId: customer, description: "Weekend boost" });
      await postService(f, { serviceId: f.barrowsGlovesId, price: "500.00" });
      await postService(f, completed({ serviceId: f.barrowsGlovesId }));
      await postService(f, { status: "CANCELED", price: "999.00" });

      const counts = async (q: string) => {
        const { inProgress, completed: done, canceled } = await overview(f, `q=${q}`);

        return [inProgress, done, canceled];
      };

      expect(await counts("Barrows")).toEqual([1, 1, 0]);
      expect(await counts("ana")).toEqual([1, 0, 0]);
      expect(await counts("weekend")).toEqual([1, 0, 0]);
      expect(await counts("Level")).toEqual([1, 0, 1]);
      expect(await counts("nothing")).toEqual([0, 0, 0]);
    });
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
