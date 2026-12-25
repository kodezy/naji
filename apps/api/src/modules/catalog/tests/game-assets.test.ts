import { apiErrorSchema, type GameAsset, gameAssetPageSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { insertReferenceGame } from "../../../../test/support/reference.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("assets of a linked game", () => {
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
    const prisma = app.get(PrismaService);
    const tibia = await insertReferenceGame(prisma, {
      items: [
        "Axe",
        { name: "Magic Sword", namePt: "Espada Mágica" },
        "Rope",
        { name: "Old Sword", retired: true },
        { name: "Gold Coin", category: "Currency" },
      ],
    });
    const agent = await signUp(app);
    const reference = { gameId: tibia.id, locale: "en-US" };
    const gameId: string = (await agent.post("/api/games").send({ name: "Tibia", reference })).body.id;
    const [category] = await prisma.category.findMany({ where: { gameId, name: "Item" } });

    return {
      app,
      prisma,
      tibia,
      agent,
      gameId,
      add: (body: Record<string, unknown>) =>
        agent.post("/api/assets").send({ gameId, categoryId: category?.id, ...body }),
      page: async (query: Record<string, unknown> = {}) =>
        gameAssetPageSchema.parse(
          (await agent.get(`/api/games/${gameId}/assets`).query({ locale: "en-US", ...query })).body,
        ),
    };
  }

  function summary(items: GameAsset[]) {
    return items.map(({ name, asset, item }) => [name, asset !== null, item !== null]);
  }

  it("lists every active known item with the user's own assets, without creating any", async () => {
    const { prisma, add, page } = await setup();

    await add({ name: "Birthday Cake" });
    const { items, total } = await page();

    expect(total).toBe(5);
    expect(summary(items)).toEqual([
      ["Axe", false, true],
      ["Birthday Cake", true, false],
      ["Gold Coin", true, true],
      ["Magic Sword", false, true],
      ["Rope", false, true],
    ]);
    expect(await prisma.asset.count()).toBe(2);
  });

  it("lists an item once when the user has it, linked and renamed or typed by hand", async () => {
    const { add, page, tibia, agent } = await setup();
    const linked = await add({ name: undefined, referenceId: tibia.itemId("Magic Sword"), locale: "en-US" });

    await agent.patch(`/api/assets/${linked.body.id}`).send({ name: "MS" });
    await add({ name: "AXE" });

    expect(summary((await page()).items)).toEqual([
      ["AXE", true, false],
      ["Gold Coin", true, true],
      ["MS", true, true],
      ["Rope", false, true],
    ]);
    expect(summary((await page({ q: "magica" })).items)).toEqual([["MS", true, true]]);
  });

  it("pages and searches both sources, with names in the asked language", async () => {
    const { add, page } = await setup();

    await add({ name: "Sword Rack" });

    expect((await page({ page: 2, pageSize: 2 })).items.map(({ name }) => name)).toEqual(["Magic Sword", "Rope"]);
    expect((await page({ page: 2, pageSize: 2 })).total).toBe(5);
    expect((await page({ q: "SWORD" })).items.map(({ name }) => name)).toEqual(["Magic Sword", "Sword Rack"]);
    expect((await page({ q: "sword magic", locale: "pt-BR" })).items.map(({ name }) => name)).toEqual([
      "Espada Mágica",
    ]);
    expect(await page({ q: "nothing" })).toEqual({ items: [], total: 0 });
  });

  it("hides the game from another user and refuses a game that is not linked", async () => {
    const { app, agent, gameId } = await setup();
    const stranger = await signUp(app, "stranger@mail.com");
    const custom = await agent.post("/api/games").send({ name: "Custom" });
    const refused = await agent.get(`/api/games/${custom.body.id}/assets?locale=en-US`);

    expect((await stranger.get(`/api/games/${gameId}/assets?locale=en-US`)).status).toBe(404);
    expect(refused.status).toBe(409);
    expect(apiErrorSchema.parse(refused.body).code).toBe("CONFLICT");
  });
});
