import { assetSchema, categorySchema, gameSchema, type InventoryAsset, inventoryAssetSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { PrismaService } from "../src/shared/prisma/prisma.service.js";
import { resetDatabase } from "./support/db.js";
import { testApp } from "./support/http.js";
import { createLedgerFixture, type LedgerFixture, postTransaction, signUp } from "./support/ledger-fixture.js";

describe("inventory", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function inventory(f: LedgerFixture, query = ""): Promise<InventoryAsset[]> {
    const response = await f.agent.get(`/api/inventory${query ? `?${query}` : ""}`);

    expect(response.status).toBe(200);

    return z.array(inventoryAssetSchema).parse(response.body);
  }

  async function buyGold(f: LedgerFixture, quantity: number, total: string) {
    await postTransaction(f, {
      quantity,
      total,
      occurredOn: "2026-11-03T00:00",
      assetId: f.goldId,
      serverId: undefined,
    });
  }

  it("consolidates an asset across accounts and breaks it down per stock", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-01T00:00" });
    await postTransaction(f, {
      quantity: 1,
      total: "160.00",
      occurredOn: "2026-11-02T00:00",
      accountId: f.otherAccountId,
    });

    expect(await inventory(f)).toEqual([
      {
        assetId: f.swordId,
        name: "Sword",
        category: "Item",
        categoryIcon: "package",
        gameId: f.gameId,
        game: "Tibia",
        quantity: 3,
        cost: "360.0000000000",
        averageCost: "120.00",
        stocks: [
          {
            accountId: f.otherAccountId,
            account: "Alt",
            serverId: f.serverId,
            server: "Antica",
            quantity: 1,
            cost: "160.00",
            averageCost: "160.00",
          },
          {
            accountId: f.accountId,
            account: "Main",
            serverId: f.serverId,
            server: "Antica",
            quantity: 2,
            cost: "200.00",
            averageCost: "100.00",
          },
        ],
      },
    ]);
  });

  it("lists a currency stock without a server", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    await buyGold(f, 500, "50.00");

    const [gold] = await inventory(f);

    expect(gold?.stocks).toEqual([
      {
        accountId: f.accountId,
        account: "Main",
        serverId: null,
        server: null,
        quantity: 500,
        cost: "50.00",
        averageCost: "0.10",
      },
    ]);
  });

  it("omits empty stock and ignores a period", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-01-01T00:00" });
    await buyGold(f, 5, "50.00");
    await postTransaction(f, {
      type: "SELL",
      quantity: 5,
      total: "60.00",
      occurredOn: "2026-11-04T00:00",
      assetId: f.goldId,
      serverId: undefined,
    });

    const rows = await inventory(f, "from=2026-11-01&to=2026-11-30");

    expect(rows.map(({ name, quantity }) => `${name}:${quantity}`)).toEqual(["Sword:2"]);
  });

  it("keeps both positions when piles cancel and values only the positive units after filtering", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    await postTransaction(f, { quantity: 4, total: "1.01", occurredOn: "2026-11-01T00:00" });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "1.00", occurredOn: "2026-11-02T00:00" });
    await postTransaction(f, {
      type: "SELL",
      quantity: 3,
      total: "2.00",
      occurredOn: "2026-11-02T00:00",
      accountId: f.otherAccountId,
    });

    expect(await inventory(f)).toMatchObject([
      {
        gameId: f.gameId,
        assetId: f.swordId,
        quantity: 0,
        cost: "0.7575000000",
        averageCost: "0.25",
        stocks: [
          { accountId: f.otherAccountId, quantity: -3, cost: "0.00", averageCost: null },
          { accountId: f.accountId, quantity: 3, cost: "0.76", averageCost: "0.25" },
        ],
      },
    ]);
    expect(await inventory(f, `accountId=${f.accountId}`)).toMatchObject([
      { quantity: 3, cost: "0.7575000000", averageCost: "0.25" },
    ]);
    expect(await inventory(f, `accountId=${f.otherAccountId}`)).toMatchObject([
      { quantity: -3, cost: "0.0000000000", averageCost: null },
    ]);
  });

  it("keeps same-named assets from separate games distinct", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    const game = gameSchema.parse((await f.agent.post("/api/games").send({ name: "Ragnarok" })).body);
    const categories = categorySchema.array().parse((await f.agent.get(`/api/categories?gameId=${game.id}`)).body);
    const category = categories.find(({ name }) => name === "Item");
    const sword = assetSchema.parse(
      (await f.agent.post("/api/assets").send({ name: "Sword", gameId: game.id, categoryId: category?.id })).body,
    );

    expect((await postTransaction(f, { quantity: 3 })).status).toBe(201);
    expect(
      (
        await postTransaction(f, {
          gameId: game.id,
          assetId: sword.id,
          accountId: undefined,
          serverId: undefined,
          quantity: 5,
        })
      ).status,
    ).toBe(201);

    expect(await inventory(f)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ gameId: f.gameId, game: "Tibia", assetId: f.swordId, name: "Sword", quantity: 3 }),
        expect.objectContaining({ gameId: game.id, game: "Ragnarok", assetId: sword.id, name: "Sword", quantity: 5 }),
      ]),
    );
    expect(await inventory(f, `gameId=${game.id}`)).toMatchObject([{ assetId: sword.id, quantity: 5 }]);
  });

  it("narrows by game, account, server, category, and asset", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-01T00:00" });
    await postTransaction(f, {
      quantity: 1,
      total: "160.00",
      occurredOn: "2026-11-02T00:00",
      accountId: f.otherAccountId,
    });
    await buyGold(f, 500, "50.00");

    const names = async (query: string) =>
      (await inventory(f, query)).map(({ name, quantity }) => `${name}:${quantity}`);

    expect(await names(`gameId=${f.gameId}`)).toEqual(["Gold:500", "Sword:3"]);
    expect(await names(`accountId=${f.accountId}`)).toEqual(["Gold:500", "Sword:2"]);
    expect(await names(`accountId=${f.otherAccountId}`)).toEqual(["Sword:1"]);
    expect(await names(`serverId=${f.serverId}`)).toEqual(["Sword:3"]);
    expect(await names(`categoryId=${f.categoryId}`)).toEqual(["Sword:3"]);
    expect(await names(`assetId=${f.goldId}`)).toEqual(["Gold:500"]);
  });

  it("accepts several ids per filter as a union and combines filters with AND", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    await postTransaction(f, { quantity: 2, total: "200.00", occurredOn: "2026-11-01T00:00" });
    await postTransaction(f, {
      quantity: 1,
      total: "160.00",
      occurredOn: "2026-11-02T00:00",
      accountId: f.otherAccountId,
    });
    await buyGold(f, 500, "50.00");

    const names = async (query: string) =>
      (await inventory(f, query)).map(({ name, quantity }) => `${name}:${quantity}`);

    expect(await names(`assetId=${f.swordId},${f.goldId}`)).toEqual(["Gold:500", "Sword:3"]);
    expect(await names(`accountId=${f.accountId},${f.otherAccountId}`)).toEqual(["Gold:500", "Sword:3"]);
    expect(await names(`assetId=${f.swordId},${f.goldId}&accountId=${f.otherAccountId}`)).toEqual(["Sword:1"]);
    expect(await names(`accountId=${f.accountId},${f.accountId}`)).toEqual(["Gold:500", "Sword:2"]);
    expect((await f.agent.get("/api/inventory?assetId=,")).status).toBe(400);
  });

  it("includes null-account stock in all-accounts and excludes it from an account filter", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    await postTransaction(f, { accountId: undefined, serverId: undefined, quantity: 4, total: "400.00" });
    await postTransaction(f, { quantity: 1, total: "100.00" });

    const names = async (query = "") => (await inventory(f, query)).map(({ name, quantity }) => `${name}:${quantity}`);

    expect(await names()).toEqual(["Sword:5"]);
    expect(await names(`accountId=${f.accountId}`)).toEqual(["Sword:1"]);

    const [sword] = await inventory(f);

    expect(sword?.stocks).toEqual([
      {
        accountId: null,
        account: null,
        serverId: null,
        server: null,
        quantity: 4,
        cost: "400.00",
        averageCost: "100.00",
      },
      {
        accountId: f.accountId,
        account: "Main",
        serverId: f.serverId,
        server: "Antica",
        quantity: 1,
        cost: "100.00",
        averageCost: "100.00",
      },
    ]);
  });

  it("never shows another user's stock", async () => {
    const { app } = await ready;
    const mine = await createLedgerFixture(app, "mine@mail.com");

    await postTransaction(mine, { quantity: 2, total: "200.00", occurredOn: "2026-11-02T00:00" });

    const other = await signUp(app, "other@mail.com");
    const response = await other.get("/api/inventory");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("no longer serves the dashboard route", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);

    expect((await f.agent.get("/api/dashboard/inventory")).status).toBe(404);
  });
});
