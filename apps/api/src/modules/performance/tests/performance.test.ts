import {
  assetSchema,
  categorySchema,
  gameSchema,
  seriesSchema,
  topAssetSchema,
  topCategorySchema,
  topCommunitySchema,
  topCustomerSchema,
  topGameSchema,
  totalsSchema,
} from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postTransaction,
  signUp,
} from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const NOVEMBER = "from=2026-11-01&to=2026-11-30";

describe("performance", () => {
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

    await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-02T00:00" });
    await postTransaction(f, { quantity: 1, total: "160.00", occurredOn: "2026-11-05T00:00" });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "180.00", occurredOn: "2026-11-10T00:00" });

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
      const current = await get(f, `/api/performance/summary?${NOVEMBER}`, totalsSchema);

      expect(current).toEqual({
        totalPurchases: "360.00",
        totalSales: "180.00",
        realizedProfit: "60.00",
        balance: "-180.00",
      });
    });

    it("returns zeros for a period without activity", async () => {
      const f = await prdScenario();
      const current = await get(f, "/api/performance/summary?from=2025-01-01&to=2025-01-31", totalsSchema);

      expect(current).toEqual({
        totalPurchases: "0.00",
        totalSales: "0.00",
        realizedProfit: "0.00",
        balance: "0.00",
      });
    });

    it("excludes an earlier buy from the period", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);

      await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-10-20T00:00" });
      await postTransaction(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-10T00:00" });

      const current = await get(f, `/api/performance/summary?${NOVEMBER}`, totalsSchema);

      expect(current).toEqual({
        totalPurchases: "0.00",
        totalSales: "150.00",
        realizedProfit: "50.00",
        balance: "150.00",
      });
    });

    it("filters by game, account, category, asset, customer, and server", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);
      const customer = (await f.agent.post("/api/customers").send({ name: "Ana" })).body.id as string;

      await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-02T00:00", customerId: customer });
      await postTransaction(f, {
        quantity: 1000,
        total: "40.00",
        occurredOn: "2026-11-03T00:00",
        assetId: f.goldId,
        serverId: undefined,
      });
      await postTransaction(f, {
        quantity: 1,
        total: "90.00",
        occurredOn: "2026-11-04T00:00",
        accountId: f.otherAccountId,
      });

      const total = async (query: string) =>
        (await get(f, `/api/performance/summary?${NOVEMBER}&${query}`, totalsSchema)).totalPurchases;

      expect(await total(`gameId=${f.gameId}`)).toBe("330.00");
      expect(await total(`accountId=${f.accountId}`)).toBe("240.00");
      expect(await total(`assetId=${f.swordId}`)).toBe("290.00");
      expect(await total(`categoryId=${f.categoryId}`)).toBe("290.00");
      expect(await total(`customerId=${customer}`)).toBe("200.00");
      expect(await total(`serverId=${f.serverId}`)).toBe("290.00");
      expect(await total(`accountId=${f.accountId},${f.otherAccountId}`)).toBe("330.00");
      expect(await total(`assetId=${f.swordId},${f.goldId}`)).toBe("330.00");
    });

    it("requires a valid period", async () => {
      const f = await prdScenario();

      expect((await f.agent.get("/api/performance/summary")).status).toBe(400);
      expect((await f.agent.get("/api/performance/summary?from=2026-11-30&to=2026-11-01")).status).toBe(400);
      expect((await f.agent.get("/api/performance/summary?from=0001-01-01&to=2026-11-01")).status).toBe(400);
    });

    it("rejects an unauthenticated request", async () => {
      const { app } = await ready;
      const response = await (await import("../../../../test/support/http.js"))
        .newAgent(app)
        .get(`/api/performance/summary?${NOVEMBER}`);

      expect(response.status).toBe(401);
    });
  });

  describe("series", () => {
    it("zero-fills every day and accumulates the profit from zero", async () => {
      const f = await prdScenario();
      const { granularity, buckets } = await get(f, `/api/performance/series?${NOVEMBER}`, seriesSchema);

      expect(granularity).toBe("day");
      expect(buckets).toHaveLength(30);
      expect(buckets[0]).toEqual({
        start: "2026-11-01",
        purchases: "0.00",
        sales: "0.00",
        serviceSales: "0.00",
        profit: "0.00",
        cumulativeProfit: "0.00",
        margin: null,
        roi: null,
      });
      expect(buckets[1]).toMatchObject({
        start: "2026-11-02",
        purchases: "200.00",
        cumulativeProfit: "0.00",
        margin: null,
        roi: null,
      });
      expect(buckets[9]).toEqual({
        start: "2026-11-10",
        purchases: "0.00",
        sales: "180.00",
        serviceSales: "0.00",
        profit: "60.00",
        cumulativeProfit: "60.00",
        margin: "33.33",
        roi: "50.00",
      });
      expect(buckets[29]).toMatchObject({ cumulativeProfit: "60.00", margin: "33.33", roi: "50.00" });
    });

    it("groups recorded times into hours and includes empty hours across midnight", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);

      await postTransaction(f, { quantity: 1, total: "100.00", occurredOn: "2026-11-29T23:00" });
      await postTransaction(f, { quantity: 1, total: "100.00", occurredOn: "2026-11-29T23:59" });
      await postTransaction(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-30T00:01" });
      await postTransaction(f, { quantity: 1, total: "80.00", occurredOn: "2026-12-01T00:00" });

      const { granularity, buckets } = await get(
        f,
        "/api/performance/series?from=2026-11-29&to=2026-11-30&granularity=hour",
        seriesSchema,
      );

      expect(granularity).toBe("hour");
      expect(buckets).toHaveLength(48);
      expect(buckets[0]).toMatchObject({ start: "2026-11-29T00:00", purchases: "0.00", cumulativeProfit: "0.00" });
      expect(buckets[23]).toMatchObject({ start: "2026-11-29T23:00", purchases: "200.00" });
      expect(buckets[24]).toMatchObject({
        start: "2026-11-30T00:00",
        sales: "150.00",
        profit: "50.00",
        cumulativeProfit: "50.00",
        margin: "33.33",
        roi: "50.00",
      });
      expect(buckets[47]).toMatchObject({ start: "2026-11-30T23:00", purchases: "0.00", cumulativeProfit: "50.00" });
    });

    it("groups by week starting on Monday", async () => {
      const f = await prdScenario();
      const { granularity, buckets } = await get(
        f,
        "/api/performance/series?from=2026-11-01&to=2026-11-30&granularity=week",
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
        "/api/performance/series?from=2026-01-01&to=2026-12-31",
        seriesSchema,
      );

      expect(granularity).toBe("month");
      expect(buckets).toHaveLength(12);
      expect(buckets[10]).toMatchObject({ start: "2026-11-01", purchases: "360.00", sales: "180.00", profit: "60.00" });
    });

    it("excludes transactions outside the period", async () => {
      const f = await prdScenario();

      await postTransaction(f, { quantity: 1, total: "999.00", occurredOn: "2026-10-31T00:00" });

      const { buckets } = await get(f, `/api/performance/series?${NOVEMBER}`, seriesSchema);

      expect(buckets.reduce((sum, { purchases }) => sum + Number(purchases), 0)).toBe(360);
    });

    it("computes margin and roi per bucket and leaves buy-only days empty", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);

      await postTransaction(f, { quantity: 1, total: "100.00", occurredOn: "2026-11-02T00:00" });
      await postTransaction(f, { type: "SELL", quantity: 1, total: "40.00", occurredOn: "2026-11-10T00:00" });

      const { buckets } = await get(f, `/api/performance/series?${NOVEMBER}&granularity=day`, seriesSchema);

      expect(buckets[1]).toMatchObject({ purchases: "100.00", margin: null, roi: null });
      expect(buckets[9]).toMatchObject({
        sales: "40.00",
        profit: "-60.00",
        margin: "-150.00",
        roi: "-60.00",
      });
    });
  });

  describe("rankings", () => {
    async function withCustomers() {
      const { app } = await ready;
      const f = await createLedgerFixture(app);
      const ana = (await f.agent.post("/api/customers").send({ name: "Ana" })).body.id as string;
      const bruno = (await f.agent.post("/api/customers").send({ name: "Bruno" })).body.id as string;

      await postTransaction(f, { quantity: 10, total: "1000.00", occurredOn: "2026-11-01T00:00", customerId: bruno });
      await postTransaction(f, {
        type: "SELL",
        quantity: 2,
        total: "300.00",
        occurredOn: "2026-11-05T00:00",
        customerId: ana,
      });
      await postTransaction(f, {
        type: "SELL",
        quantity: 1,
        total: "110.00",
        occurredOn: "2026-11-06T00:00",
        customerId: bruno,
      });
      await postTransaction(f, { type: "SELL", quantity: 1, total: "500.00", occurredOn: "2026-11-07T00:00" });

      return { f, ana, bruno };
    }

    it("ranks customers by realized profit and skips transactions without a customer", async () => {
      const { f, ana, bruno } = await withCustomers();
      const rows = await get(f, `/api/performance/top-customers?${NOVEMBER}`, z.array(topCustomerSchema));

      expect(rows).toEqual([
        { customerId: ana, name: "Ana", value: "100.00" },
        { customerId: bruno, name: "Bruno", value: "10.00" },
      ]);
    });

    it("ranks customers by what they bought from you, leaving out what you bought from them", async () => {
      const { f, ana, bruno } = await withCustomers();
      const rows = await get(f, `/api/performance/top-customers?${NOVEMBER}&metric=sales`, z.array(topCustomerSchema));

      expect(rows).toEqual([
        { customerId: ana, name: "Ana", value: "300.00" },
        { customerId: bruno, name: "Bruno", value: "110.00" },
      ]);
    });

    it("honors the limit", async () => {
      const { f } = await withCustomers();
      const rows = await get(f, `/api/performance/top-customers?${NOVEMBER}&limit=1`, z.array(topCustomerSchema));

      expect(rows).toHaveLength(1);
      expect((await f.agent.get(`/api/performance/top-customers?${NOVEMBER}&limit=21`)).status).toBe(400);
    });

    async function withCommunities() {
      const { f, ana, bruno } = await withCustomers();
      const guild = (await f.agent.post("/api/communities").send({ name: "Guild" })).body.id as string;
      const forum = (await f.agent.post("/api/communities").send({ name: "Forum" })).body.id as string;
      const suppliers = (await f.agent.post("/api/communities").send({ name: "Suppliers" })).body.id as string;
      const dana = (await f.agent.post("/api/customers").send({ name: "Dana", communityIds: [suppliers] })).body
        .id as string;

      await f.agent.patch(`/api/customers/${ana}`).send({ communityIds: [guild] });
      await f.agent.patch(`/api/customers/${bruno}`).send({ communityIds: [guild, forum] });
      await f.agent.post("/api/communities").send({ name: "Idle" });
      await postTransaction(f, { quantity: 1, total: "50.00", occurredOn: "2026-11-08T00:00", customerId: dana });

      return { f, guild, forum, suppliers };
    }

    it("ranks communities by realized profit and omits those without a sale", async () => {
      const { f, guild, forum } = await withCommunities();
      const rows = await get(f, `/api/performance/top-communities?${NOVEMBER}`, z.array(topCommunitySchema));

      expect(rows).toEqual([
        { communityId: guild, name: "Guild", value: "110.00" },
        { communityId: forum, name: "Forum", value: "10.00" },
      ]);
    });

    it("ranks communities by sales, counting a shared customer in each and leaving out purchases", async () => {
      const { f, guild, forum } = await withCommunities();
      const rows = await get(
        f,
        `/api/performance/top-communities?${NOVEMBER}&metric=sales`,
        z.array(topCommunitySchema),
      );

      expect(rows).toEqual([
        { communityId: guild, name: "Guild", value: "410.00" },
        { communityId: forum, name: "Forum", value: "110.00" },
      ]);
    });

    it("breaks ties by name, honors the limit, and shows only the filtered communities", async () => {
      const { f, guild, forum } = await withCommunities();
      const tied = await f.agent.post("/api/communities").send({ name: "Aaa" });
      const customer = (await f.agent.post("/api/customers").send({ name: "Eli", communityIds: [tied.body.id] })).body
        .id;

      await postTransaction(f, {
        type: "SELL",
        quantity: 1,
        total: "110.00",
        occurredOn: "2026-11-09T00:00",
        customerId: customer,
      });

      const all = await get(
        f,
        `/api/performance/top-communities?${NOVEMBER}&metric=sales`,
        z.array(topCommunitySchema),
      );
      const limited = await get(f, `/api/performance/top-communities?${NOVEMBER}&limit=1`, z.array(topCommunitySchema));
      const scoped = await get(
        f,
        `/api/performance/top-communities?${NOVEMBER}&communityId=${forum}`,
        z.array(topCommunitySchema),
      );

      expect(all.map(({ name }) => name)).toEqual(["Guild", "Aaa", "Forum"]);
      expect(limited.map(({ communityId }) => communityId)).toEqual([guild]);
      expect(scoped.map(({ communityId }) => communityId)).toEqual([forum]);
      expect((await f.agent.get(`/api/performance/top-communities?${NOVEMBER}&limit=21`)).status).toBe(400);
    });

    it("returns nothing when no community has trades in the period", async () => {
      const { f } = await withCommunities();
      const rows = await get(
        f,
        "/api/performance/top-communities?from=2025-01-01&to=2025-01-31",
        z.array(topCommunitySchema),
      );

      expect(rows).toEqual([]);
    });

    async function withAssets() {
      const { app } = await ready;
      const f = await createLedgerFixture(app);

      await postTransaction(f, { quantity: 10, total: "1000.00", occurredOn: "2026-11-01T00:00" });
      await postTransaction(f, {
        quantity: 1000,
        total: "1000.00",
        occurredOn: "2026-11-01T00:00",
        assetId: f.goldId,
        serverId: undefined,
      });
      await postTransaction(f, { type: "SELL", quantity: 2, total: "300.00", occurredOn: "2026-11-05T00:00" });
      await postTransaction(f, {
        type: "SELL",
        quantity: 500,
        total: "510.00",
        occurredOn: "2026-11-06T00:00",
        assetId: f.goldId,
        serverId: undefined,
      });

      return f;
    }

    it("keeps identical asset names separate across games and consolidates financial totals", async () => {
      const f = await prdScenario();
      const game = gameSchema.parse((await f.agent.post("/api/games").send({ name: "Albion" })).body);
      const categories = categorySchema.array().parse((await f.agent.get(`/api/categories?gameId=${game.id}`)).body);
      const categoryId = categories.find(({ name }) => name === "Item")?.id ?? "";
      const asset = assetSchema.parse(
        (await f.agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Sword" })).body,
      );

      await postTransaction(f, {
        gameId: game.id,
        assetId: asset.id,
        accountId: undefined,
        serverId: undefined,
        type: "SELL",
        quantity: 1,
        total: "100.00",
        occurredOn: "2026-11-10T00:00",
      });

      const ranking = (query: string) =>
        get(f, `/api/performance/top-assets?${NOVEMBER}&${query}`, topAssetSchema.array());
      expect(await ranking("metric=profit")).toMatchObject([
        { assetId: asset.id, gameId: game.id, game: "Albion", name: "Sword", value: "100.00" },
        { assetId: f.swordId, gameId: f.gameId, game: "RuneScape", name: "Sword", value: "60.00" },
      ]);
      expect((await ranking("metric=sales")).map(({ assetId }) => assetId)).toEqual([f.swordId, asset.id]);
      expect(await ranking(`metric=sales&gameId=${game.id}`)).toMatchObject([{ assetId: asset.id, value: "100.00" }]);
      expect(await get(f, `/api/performance/summary?${NOVEMBER}`, totalsSchema)).toEqual({
        totalPurchases: "360.00",
        totalSales: "280.00",
        realizedProfit: "160.00",
        balance: "-80.00",
      });
      expect((await get(f, `/api/performance/series?${NOVEMBER}`, seriesSchema)).buckets[9]).toMatchObject({
        sales: "280.00",
        profit: "160.00",
      });
      expect(await get(f, `/api/performance/top-categories?${NOVEMBER}`, topCategorySchema.array())).toEqual([
        { name: "Item", value: "160.00", profit: "160.00", categoryIds: [f.categoryId, categoryId].sort() },
      ]);
    });

    it("ranks assets by realized profit", async () => {
      const f = await withAssets();
      const rows = await get(f, `/api/performance/top-assets?${NOVEMBER}`, z.array(topAssetSchema));

      expect(rows).toEqual([
        {
          assetId: f.swordId,
          gameId: f.gameId,
          game: "RuneScape",
          name: "Sword",
          category: "Item",
          value: "100.00",
          profit: "100.00",
        },
        {
          assetId: f.goldId,
          gameId: f.gameId,
          game: "RuneScape",
          name: "Gold",
          category: "Currency",
          value: "10.00",
          profit: "10.00",
        },
      ]);
    });

    it("ranks assets by sales", async () => {
      const f = await withAssets();
      const rows = await get(f, `/api/performance/top-assets?${NOVEMBER}&metric=sales`, z.array(topAssetSchema));

      expect(rows).toEqual([
        {
          assetId: f.goldId,
          gameId: f.gameId,
          game: "RuneScape",
          name: "Gold",
          category: "Currency",
          value: "510.00",
          profit: "10.00",
        },
        {
          assetId: f.swordId,
          gameId: f.gameId,
          game: "RuneScape",
          name: "Sword",
          category: "Item",
          value: "300.00",
          profit: "100.00",
        },
      ]);
    });
  });

  it("ranks assets and categories by ROI and rejects it for the other rankings", async () => {
    const f = await prdScenario();
    const assets = await get(f, `/api/performance/top-assets?${NOVEMBER}&metric=roi`, topAssetSchema.array());
    const categories = await get(
      f,
      `/api/performance/top-categories?${NOVEMBER}&metric=roi`,
      topCategorySchema.array(),
    );

    expect(assets).toMatchObject([{ assetId: f.swordId, value: "50.00", profit: "60.00" }]);
    expect(categories).toMatchObject([{ name: "Item", value: "50.00", profit: "60.00" }]);
    expect((await f.agent.get(`/api/performance/top-games?${NOVEMBER}&metric=roi`)).status).toBe(400);
    expect((await f.agent.get(`/api/performance/top-customers?${NOVEMBER}&metric=roi`)).status).toBe(400);
  });

  describe("top games", () => {
    async function withGames() {
      const { app } = await ready;
      const f = await createLedgerFixture(app);
      const albion = gameSchema.parse((await f.agent.post("/api/games").send({ name: "Albion" })).body);
      const categories = z.array(categorySchema).parse((await f.agent.get(`/api/categories?gameId=${albion.id}`)).body);
      const categoryId = categories.find(({ name }) => name === "Item")?.id ?? "";
      const hide = assetSchema.parse(
        (await f.agent.post("/api/assets").send({ gameId: albion.id, categoryId, name: "Hide" })).body,
      );

      await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-02T00:00" });
      await postTransaction(f, {
        gameId: albion.id,
        assetId: hide.id,
        accountId: undefined,
        serverId: undefined,
        quantity: 1,
        total: "10.00",
        occurredOn: "2026-11-03T00:00",
      });
      await postTransaction(f, {
        gameId: albion.id,
        assetId: hide.id,
        accountId: undefined,
        serverId: undefined,
        type: "SELL",
        quantity: 1,
        total: "100.00",
        occurredOn: "2026-11-10T00:00",
      });

      return { f, albionId: albion.id };
    }

    it("ranks games by realized profit and skips a buy-only game", async () => {
      const { f, albionId } = await withGames();
      const rows = await get(f, `/api/performance/top-games?${NOVEMBER}`, z.array(topGameSchema));

      expect(rows).toEqual([{ gameId: albionId, name: "Albion", value: "90.00" }]);
    });

    it("ranks by sales and applies the limit after sorting", async () => {
      const { f, albionId } = await withGames();

      await postTransaction(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-30T23:59" });

      const path = `/api/performance/top-games?${NOVEMBER}&limit=1`;

      expect(await get(f, path, topGameSchema.array())).toEqual([{ gameId: albionId, name: "Albion", value: "90.00" }]);
      expect(await get(f, `${path}&metric=sales`, topGameSchema.array())).toEqual([
        { gameId: f.gameId, name: "RuneScape", value: "150.00" },
      ]);
    });

    it("returns an empty list when the period has no activity", async () => {
      const { f } = await withGames();
      const rows = await get(f, "/api/performance/top-games?from=2025-01-01&to=2025-01-31", z.array(topGameSchema));

      expect(rows).toEqual([]);
    });

    it("honors the game filter", async () => {
      const { f, albionId } = await withGames();

      await postTransaction(f, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-15T00:00" });

      const rows = await get(f, `/api/performance/top-games?${NOVEMBER}&gameId=${albionId}`, topGameSchema.array());

      expect(rows).toEqual([{ gameId: albionId, name: "Albion", value: "90.00" }]);
    });
  });

  describe("top categories", () => {
    async function withCategories() {
      const { app } = await ready;
      const f = await createLedgerFixture(app);
      const categories = z.array(categorySchema).parse((await f.agent.get(`/api/categories?gameId=${f.gameId}`)).body);
      const itemId = categories.find(({ name }) => name === "Item")?.id ?? "";
      const currencyId = categories.find(({ name }) => name === "Currency")?.id ?? "";

      await postTransaction(f, { quantity: 10, total: "1000.00", occurredOn: "2026-11-01T00:00" });
      await postTransaction(f, {
        quantity: 1000,
        total: "1000.00",
        occurredOn: "2026-11-01T00:00",
        assetId: f.goldId,
        serverId: undefined,
      });
      await postTransaction(f, { type: "SELL", quantity: 2, total: "300.00", occurredOn: "2026-11-05T00:00" });
      await postTransaction(f, {
        type: "SELL",
        quantity: 500,
        total: "510.00",
        occurredOn: "2026-11-06T00:00",
        assetId: f.goldId,
        serverId: undefined,
      });

      return { f, itemId, currencyId };
    }

    it("ranks categories by realized profit", async () => {
      const { f, itemId, currencyId } = await withCategories();
      const rows = await get(f, `/api/performance/top-categories?${NOVEMBER}`, z.array(topCategorySchema));

      expect(rows).toEqual([
        { name: "Item", value: "100.00", profit: "100.00", categoryIds: [itemId] },
        { name: "Currency", value: "10.00", profit: "10.00", categoryIds: [currencyId] },
      ]);
    });

    it("ranks categories by sales", async () => {
      const { f, itemId, currencyId } = await withCategories();
      const rows = await get(f, `/api/performance/top-categories?${NOVEMBER}&metric=sales`, topCategorySchema.array());

      expect(rows).toEqual([
        { name: "Currency", value: "510.00", profit: "10.00", categoryIds: [currencyId] },
        { name: "Item", value: "300.00", profit: "100.00", categoryIds: [itemId] },
      ]);
    });

    it("keeps sales at break-even and at a loss in the profit ranking", async () => {
      const { f, itemId, currencyId } = await withCategories();

      await postTransaction(f, { type: "SELL", quantity: 1, total: "90.00", occurredOn: "2026-11-11T00:00" });
      await postTransaction(f, {
        type: "SELL",
        quantity: 50,
        total: "50.00",
        occurredOn: "2026-11-12T00:00",
        assetId: f.goldId,
        serverId: undefined,
      });

      const period = "from=2026-11-11&to=2026-11-12";

      expect(await get(f, `/api/performance/top-categories?${period}`, topCategorySchema.array())).toEqual([
        { name: "Currency", value: "0.00", profit: "0.00", categoryIds: [currencyId] },
        { name: "Item", value: "-10.00", profit: "-10.00", categoryIds: [itemId] },
      ]);
      expect(await get(f, `/api/performance/top-games?${period}`, topGameSchema.array())).toEqual([
        { gameId: f.gameId, name: "RuneScape", value: "-10.00" },
      ]);
    });

    it("returns an empty list when the period has no activity", async () => {
      const { f } = await withCategories();
      const rows = await get(
        f,
        "/api/performance/top-categories?from=2025-01-01&to=2025-01-31",
        z.array(topCategorySchema),
      );

      expect(rows).toEqual([]);
    });

    it("honors the category filter", async () => {
      const { f, currencyId } = await withCategories();
      const rows = await get(
        f,
        `/api/performance/top-categories?${NOVEMBER}&categoryId=${currencyId}`,
        z.array(topCategorySchema),
      );

      expect(rows).toEqual([{ name: "Currency", value: "10.00", profit: "10.00", categoryIds: [currencyId] }]);
    });

    it("sums the same category name across games", async () => {
      const { f, currencyId } = await withCategories();
      const albion = gameSchema.parse((await f.agent.post("/api/games").send({ name: "Albion" })).body);
      const categories = z.array(categorySchema).parse((await f.agent.get(`/api/categories?gameId=${albion.id}`)).body);
      const albionCurrencyId = categories.find(({ name }) => name === "Currency")?.id ?? "";
      const zeny = assetSchema.parse(
        (await f.agent.post("/api/assets").send({ gameId: albion.id, categoryId: albionCurrencyId, name: "Zeny" }))
          .body,
      );

      await postTransaction(f, {
        gameId: albion.id,
        assetId: zeny.id,
        accountId: undefined,
        serverId: undefined,
        quantity: 100,
        total: "50.00",
        occurredOn: "2026-11-03T00:00",
      });
      await postTransaction(f, {
        gameId: albion.id,
        assetId: zeny.id,
        accountId: undefined,
        serverId: undefined,
        type: "SELL",
        quantity: 100,
        total: "80.00",
        occurredOn: "2026-11-10T00:00",
      });

      const rows = await get(f, `/api/performance/top-categories?${NOVEMBER}`, z.array(topCategorySchema));
      const currency = rows.find((row) => row.name === "Currency");

      expect(currency).toEqual({
        name: "Currency",
        value: "40.00",
        profit: "40.00",
        categoryIds: [albionCurrencyId, currencyId].sort(),
      });

      const earlySales = await get(
        f,
        "/api/performance/top-categories?from=2026-11-01&to=2026-11-08&metric=sales&limit=1",
        topCategorySchema.array(),
      );

      expect(earlySales).toEqual([
        { name: "Currency", value: "510.00", profit: "10.00", categoryIds: [albionCurrencyId, currencyId].sort() },
      ]);
    });
  });

  it("returns empty rankings for a purchase-only period and invalidates the retired routes", async () => {
    const f = await prdScenario();
    const period = "from=2026-11-01&to=2026-11-05";

    expect(await get(f, `/api/performance/top-games?${period}&metric=sales`, topGameSchema.array())).toEqual([]);
    expect(await get(f, `/api/performance/top-categories?${period}`, topCategorySchema.array())).toEqual([]);
    expect((await f.agent.get(`/api/performance/profit-by-game?${period}`)).status).toBe(404);
    expect((await f.agent.get(`/api/performance/profit-by-category?${period}`)).status).toBe(404);
  });

  describe("isolation", () => {
    it("never mixes another user's data", async () => {
      const { app } = await ready;
      const mine = await createLedgerFixture(app, "mine@mail.com");

      await postTransaction(mine, { quantity: 2, total: "200.00", occurredOn: "2026-11-02T00:00" });
      await postTransaction(mine, { type: "SELL", quantity: 1, total: "150.00", occurredOn: "2026-11-03T00:00" });

      const other = await signUp(app, "other@mail.com");
      const summary = totalsSchema.parse((await other.get(`/api/performance/summary?${NOVEMBER}`)).body);
      const games = topGameSchema.array().parse((await other.get(`/api/performance/top-games?${NOVEMBER}`)).body);
      const categories = topCategorySchema
        .array()
        .parse((await other.get(`/api/performance/top-categories?${NOVEMBER}`)).body);

      expect(summary).toMatchObject({ totalPurchases: "0.00", totalSales: "0.00" });
      expect(games).toEqual([]);
      expect(categories).toEqual([]);
    });
  });
});
