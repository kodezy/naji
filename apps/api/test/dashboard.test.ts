import { inventoryItemSchema, seriesSchema, summarySchema, topAssetSchema, topCustomerSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { PrismaService } from "../src/shared/prisma/prisma.service.js";
import { resetDatabase } from "./support/db.js";
import { testApp } from "./support/http.js";
import { createLedgerFixture, type LedgerFixture, postTransaction, signUp } from "./support/ledger-fixture.js";

const NOVEMBER = "from=2026-11-01&to=2026-11-30";

describe("dashboard", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function prdScenario() {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-02" });
    await postTransaction(f, { quantity: 1, total: "160.00", occurredOn: "2026-11-05" });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "180.00", occurredOn: "2026-11-10" });

    return f;
  }

  async function get<T>(f: LedgerFixture, path: string, schema: z.ZodType<T>): Promise<T> {
    const response = await f.agent.get(path);

    expect(response.status).toBe(200);

    return schema.parse(response.body);
  }

  describe("summary", () => {
    it("totals purchases, sales, profit, and count for the PRD scenario", async () => {
      const f = await prdScenario();
      const { current } = await get(f, `/api/dashboard/summary?${NOVEMBER}`, summarySchema);

      expect(current).toEqual({
        totalPurchases: "360.00",
        totalSales: "180.00",
        realizedProfit: "60.00",
        transactions: 3,
      });
    });

    it("compares with the window of equal length right before", async () => {
      const f = await prdScenario();

      await postTransaction(f, { quantity: 1, total: "50.00", occurredOn: "2026-10-15" });
      await postTransaction(f, { quantity: 1, total: "70.00", occurredOn: "2026-09-30" });

      const { previous } = await get(f, `/api/dashboard/summary?${NOVEMBER}`, summarySchema);

      expect(previous).toEqual({
        totalPurchases: "50.00",
        totalSales: "0.00",
        realizedProfit: "0.00",
        transactions: 1,
      });
    });

    it("returns zeros for a period without activity", async () => {
      const f = await prdScenario();
      const { current } = await get(f, "/api/dashboard/summary?from=2025-01-01&to=2025-01-31", summarySchema);

      expect(current).toEqual({ totalPurchases: "0.00", totalSales: "0.00", realizedProfit: "0.00", transactions: 0 });
    });

    it("excludes an earlier buy from the period", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);

      await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-10-20" });
      await postTransaction(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-10" });

      const { current } = await get(f, `/api/dashboard/summary?${NOVEMBER}`, summarySchema);

      expect(current).toEqual({
        totalPurchases: "0.00",
        totalSales: "150.00",
        realizedProfit: "50.00",
        transactions: 1,
      });
    });

    it("filters by game, account, category, asset, customer, and world", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);
      const customer = (await f.agent.post("/api/customers").send({ name: "Ana" })).body.id as string;

      await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-02", customerId: customer });
      await postTransaction(f, {
        quantity: 1000,
        total: "40.00",
        occurredOn: "2026-11-03",
        assetId: f.goldId,
        worldId: undefined,
      });
      await postTransaction(f, { quantity: 1, total: "90.00", occurredOn: "2026-11-04", accountId: f.otherAccountId });

      const total = async (query: string) =>
        (await get(f, `/api/dashboard/summary?${NOVEMBER}&${query}`, summarySchema)).current.totalPurchases;

      expect(await total(`gameId=${f.gameId}`)).toBe("330.00");
      expect(await total(`accountId=${f.accountId}`)).toBe("240.00");
      expect(await total(`assetId=${f.swordId}`)).toBe("290.00");
      expect(await total(`categoryId=${f.categoryId}`)).toBe("330.00");
      expect(await total(`customerId=${customer}`)).toBe("200.00");
      expect(await total(`worldId=${f.worldId}`)).toBe("290.00");
    });

    it("requires a valid period", async () => {
      const f = await prdScenario();

      expect((await f.agent.get("/api/dashboard/summary")).status).toBe(400);
      expect((await f.agent.get("/api/dashboard/summary?from=2026-11-30&to=2026-11-01")).status).toBe(400);
      expect((await f.agent.get("/api/dashboard/summary?from=0001-01-01&to=2026-11-01")).status).toBe(400);
    });

    it("rejects an unauthenticated request", async () => {
      const { app } = await ready;
      const response = await (await import("./support/http.js"))
        .newAgent(app)
        .get(`/api/dashboard/summary?${NOVEMBER}`);

      expect(response.status).toBe(401);
    });
  });

  describe("series", () => {
    it("zero-fills every day and accumulates the profit from zero", async () => {
      const f = await prdScenario();
      const { granularity, buckets } = await get(f, `/api/dashboard/series?${NOVEMBER}`, seriesSchema);

      expect(granularity).toBe("day");
      expect(buckets).toHaveLength(30);
      expect(buckets[0]).toEqual({
        start: "2026-11-01",
        purchases: "0.00",
        sales: "0.00",
        profit: "0.00",
        cumulativeProfit: "0.00",
      });
      expect(buckets[1]).toMatchObject({ start: "2026-11-02", purchases: "200.00", cumulativeProfit: "0.00" });
      expect(buckets[9]).toEqual({
        start: "2026-11-10",
        purchases: "0.00",
        sales: "180.00",
        profit: "60.00",
        cumulativeProfit: "60.00",
      });
      expect(buckets[29]?.cumulativeProfit).toBe("60.00");
    });

    it("groups by week starting on Monday", async () => {
      const f = await prdScenario();
      const { granularity, buckets } = await get(
        f,
        "/api/dashboard/series?from=2026-11-01&to=2026-11-30&granularity=week",
        seriesSchema,
      );

      expect(granularity).toBe("week");
      expect(buckets.map(({ start }) => start)).toEqual([
        "2026-10-26",
        "2026-11-02",
        "2026-11-09",
        "2026-11-16",
        "2026-11-23",
        "2026-11-30",
      ]);
      expect(buckets[1]).toMatchObject({ purchases: "360.00", sales: "0.00" });
      expect(buckets[2]).toMatchObject({ sales: "180.00", profit: "60.00", cumulativeProfit: "60.00" });
    });

    it("chooses the granularity automatically for long periods", async () => {
      const f = await prdScenario();
      const { granularity, buckets } = await get(
        f,
        "/api/dashboard/series?from=2026-01-01&to=2026-12-31",
        seriesSchema,
      );

      expect(granularity).toBe("month");
      expect(buckets).toHaveLength(12);
      expect(buckets[10]).toMatchObject({ start: "2026-11-01", purchases: "360.00", sales: "180.00", profit: "60.00" });
    });

    it("excludes transactions outside the period", async () => {
      const f = await prdScenario();

      await postTransaction(f, { quantity: 1, total: "999.00", occurredOn: "2026-10-31" });

      const { buckets } = await get(f, `/api/dashboard/series?${NOVEMBER}`, seriesSchema);

      expect(buckets.reduce((sum, { purchases }) => sum + Number(purchases), 0)).toBe(360);
    });
  });

  describe("rankings", () => {
    async function withCustomers() {
      const { app } = await ready;
      const f = await createLedgerFixture(app);
      const ana = (await f.agent.post("/api/customers").send({ name: "Ana" })).body.id as string;
      const bruno = (await f.agent.post("/api/customers").send({ name: "Bruno" })).body.id as string;

      await postTransaction(f, { quantity: 10, total: "1000.00", occurredOn: "2026-11-01", customerId: bruno });
      await postTransaction(f, {
        type: "SELL",
        quantity: 2,
        total: "300.00",
        occurredOn: "2026-11-05",
        customerId: ana,
      });
      await postTransaction(f, {
        type: "SELL",
        quantity: 1,
        total: "110.00",
        occurredOn: "2026-11-06",
        customerId: bruno,
      });
      await postTransaction(f, { type: "SELL", quantity: 1, total: "500.00", occurredOn: "2026-11-07" });

      return { f, ana, bruno };
    }

    it("ranks customers by realized profit and skips transactions without a customer", async () => {
      const { f, ana, bruno } = await withCustomers();
      const rows = await get(f, `/api/dashboard/top-customers?${NOVEMBER}`, z.array(topCustomerSchema));

      expect(rows).toEqual([
        { customerId: ana, name: "Ana", value: "100.00", transactions: 1 },
        { customerId: bruno, name: "Bruno", value: "10.00", transactions: 2 },
      ]);
    });

    it("ranks customers by volume", async () => {
      const { f, ana, bruno } = await withCustomers();
      const rows = await get(f, `/api/dashboard/top-customers?${NOVEMBER}&metric=volume`, z.array(topCustomerSchema));

      expect(rows).toEqual([
        { customerId: bruno, name: "Bruno", value: "1110.00", transactions: 2 },
        { customerId: ana, name: "Ana", value: "300.00", transactions: 1 },
      ]);
    });

    it("honors the limit", async () => {
      const { f } = await withCustomers();
      const rows = await get(f, `/api/dashboard/top-customers?${NOVEMBER}&limit=1`, z.array(topCustomerSchema));

      expect(rows).toHaveLength(1);
      expect((await f.agent.get(`/api/dashboard/top-customers?${NOVEMBER}&limit=21`)).status).toBe(400);
    });

    it("ranks assets by realized profit with the quantity sold", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);

      await postTransaction(f, { quantity: 10, total: "1000.00", occurredOn: "2026-11-01" });
      await postTransaction(f, {
        quantity: 1000,
        total: "100.00",
        occurredOn: "2026-11-01",
        assetId: f.goldId,
        worldId: undefined,
      });
      await postTransaction(f, { type: "SELL", quantity: 2, total: "300.00", occurredOn: "2026-11-05" });
      await postTransaction(f, {
        type: "SELL",
        quantity: 500,
        total: "80.00",
        occurredOn: "2026-11-06",
        assetId: f.goldId,
        worldId: undefined,
      });

      const rows = await get(f, `/api/dashboard/top-assets?${NOVEMBER}`, z.array(topAssetSchema));

      expect(rows).toEqual([
        { assetId: f.swordId, name: "Sword", category: "Item", profit: "100.00", quantitySold: 2 },
        { assetId: f.goldId, name: "Gold", category: "Item", profit: "30.00", quantitySold: 500 },
      ]);
    });
  });

  describe("inventory", () => {
    it("consolidates the same asset across accounts", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);

      await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-01" });
      await postTransaction(f, { quantity: 1, total: "160.00", occurredOn: "2026-11-02", accountId: f.otherAccountId });

      const rows = await get(f, "/api/dashboard/inventory", z.array(inventoryItemSchema));

      expect(rows).toEqual([
        { assetId: f.swordId, name: "Sword", category: "Item", quantity: 3, cost: "360.00", averageCost: "120.00" },
      ]);
    });

    it("ignores the period and omits empty stock", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);

      await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-01-01" });
      await postTransaction(f, {
        quantity: 5,
        total: "50.00",
        occurredOn: "2026-02-01",
        assetId: f.goldId,
        worldId: undefined,
      });
      await postTransaction(f, {
        type: "SELL",
        quantity: 5,
        total: "60.00",
        occurredOn: "2026-02-02",
        assetId: f.goldId,
        worldId: undefined,
      });

      const rows = await get(f, `/api/dashboard/inventory?${NOVEMBER}`, z.array(inventoryItemSchema));

      expect(rows.map(({ name, quantity }) => ({ name, quantity }))).toEqual([{ name: "Sword", quantity: 2 }]);
    });

    it("filters by account and world, and a world excludes the currency", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);

      await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-01" });
      await postTransaction(f, { quantity: 1, total: "160.00", occurredOn: "2026-11-02", accountId: f.otherAccountId });
      await postTransaction(f, {
        quantity: 500,
        total: "50.00",
        occurredOn: "2026-11-03",
        assetId: f.goldId,
        worldId: undefined,
      });

      const names = async (query: string) =>
        (await get(f, `/api/dashboard/inventory?${query}`, z.array(inventoryItemSchema))).map(
          ({ name, quantity }) => `${name}:${quantity}`,
        );

      expect(await names(`accountId=${f.accountId}`)).toEqual(["Gold:500", "Sword:2"]);
      expect(await names(`accountId=${f.otherAccountId}`)).toEqual(["Sword:1"]);
      expect(await names(`worldId=${f.worldId}`)).toEqual(["Sword:3"]);
    });
  });

  describe("isolation", () => {
    it("never mixes another user's data", async () => {
      const { app } = await ready;
      const mine = await createLedgerFixture(app, "mine@mail.com");

      await postTransaction(mine, { quantity: 2, total: "200.00", occurredOn: "2026-11-02" });

      const other = await signUp(app, "other@mail.com");
      const summary = summarySchema.parse((await other.get(`/api/dashboard/summary?${NOVEMBER}`)).body);
      const inventory = (await other.get("/api/dashboard/inventory")).body;

      expect(summary.current.transactions).toBe(0);
      expect(inventory).toEqual([]);
    });
  });
});
