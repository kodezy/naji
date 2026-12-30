import { apiErrorSchema, gameSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { type TestAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { insertReferenceGame, type ReferenceSeed } from "../../../../test/support/reference.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import type { CuratedGame } from "../../reference/load/curated/curated-game.js";
import { loadGame } from "../../reference/load/loader.js";
import { createSourceClient } from "../../reference/load/source.js";

type Setup = { prisma: PrismaService; agent: TestAgent; runescape: ReferenceSeed; gameId: string };

describe("first use of reference entries", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function setup(): Promise<Setup> {
    const { app } = await ready;
    const prisma = app.get(PrismaService);
    const runescape = await insertReferenceGame(prisma, {
      servers: ["World 301", { name: "Gone", retired: true }],
      assets: ["Mithril Sword", { name: "Old Sword", retired: true }],
      services: [{ name: "Slayer task", category: "Boss" }],
    });
    const agent = await signUp(app);
    const reference = { gameId: runescape.id };
    const game = gameSchema.parse((await agent.post("/api/games").send({ name: "RuneScape", reference })).body);

    return { prisma, agent, runescape, gameId: game.id };
  }

  function assetEntry({ runescape }: Setup, name = "Mithril Sword", overrides = {}) {
    return { referenceId: runescape.assetId(name), ...overrides };
  }

  function register({ agent, gameId }: Setup, resource: "assets" | "servers" | "services", body: object) {
    return agent.post(`/api/${resource}`).send({ gameId, ...body });
  }

  function assets({ prisma }: Setup) {
    return prisma.asset.findMany({ include: { category: true } });
  }

  it("reuses the record by reference after a rename", async () => {
    const s = await setup();
    const first = await register(s, "assets", assetEntry(s));

    await s.agent.patch(`/api/assets/${first.body.id}`).send({ name: "MS" });
    const second = await register(s, "assets", assetEntry(s));

    expect(second.body).toMatchObject({ id: first.body.id, name: "MS" });
    expect(await assets(s)).toHaveLength(1);
  });

  it("reuses an asset and a server typed by hand in another case and links them", async () => {
    const s = await setup();
    const category = await s.prisma.category.findFirstOrThrow({ where: { name: "Character" } });
    const asset = await register(s, "assets", { categoryId: category.id, name: "mithril SWORD" });
    const server = await register(s, "servers", { name: "world 301" });

    const linkedAsset = await register(s, "assets", assetEntry(s));
    const linkedServer = await register(s, "servers", { referenceId: s.runescape.serverId("World 301") });

    expect(linkedAsset.body).toMatchObject({ id: asset.body.id, name: "mithril SWORD" });
    expect(linkedServer.body).toMatchObject({ id: server.body.id, name: "world 301" });
    expect(await assets(s)).toMatchObject([
      { referenceId: s.runescape.assetId("Mithril Sword"), category: { name: "Character" } },
    ]);
    expect(await s.prisma.server.findMany()).toMatchObject([{ referenceId: s.runescape.serverId("World 301") }]);
  });

  it("puts the asset in the known category even when it was renamed", async () => {
    const s = await setup();

    await s.prisma.category.updateMany({ where: { name: "Item" }, data: { name: "Gear" } });
    await register(s, "assets", assetEntry(s));

    expect(await assets(s)).toMatchObject([{ category: { name: "Gear" } }]);
  });

  it("falls back to a category with the same name, then creates it with its icon", async () => {
    const s = await setup();

    await s.prisma.category.deleteMany({ where: { name: "Item" } });
    const typed = await s.agent.post("/api/categories").send({ gameId: s.gameId, name: "ITEM", icon: "sword" });
    await register(s, "assets", assetEntry(s));

    expect(await assets(s)).toMatchObject([{ categoryId: typed.body.id, category: { name: "ITEM", icon: "sword" } }]);

    await s.prisma.asset.deleteMany();
    await s.prisma.category.deleteMany({ where: { name: "ITEM" } });
    await register(s, "assets", assetEntry(s));

    expect(await assets(s)).toMatchObject([
      { category: { name: "Item", icon: "package", referenceId: s.runescape.categoryId("ASSET", "Item") } },
    ]);
  });

  it("keeps the category the user chose and refuses one of another game", async () => {
    const s = await setup();
    const other = await s.agent.post("/api/games").send({ name: "Other" });
    const categoryIn = async (gameId: string) =>
      (await s.prisma.category.findFirstOrThrow({ where: { gameId, name: "Character" } })).id;

    const refused = await register(
      s,
      "assets",
      assetEntry(s, "Mithril Sword", { categoryId: await categoryIn(other.body.id) }),
    );

    expect(refused.status).toBe(422);
    expect(await assets(s)).toEqual([]);

    await register(s, "assets", assetEntry(s, "Mithril Sword", { categoryId: await categoryIn(s.gameId) }));

    expect(await assets(s)).toMatchObject([{ category: { name: "Character" } }]);
  });

  it("refuses an entry of another game, an unknown entry, and any entry in a custom game", async () => {
    const s = await setup();
    const other = await insertReferenceGame(s.prisma, { slug: "other", assets: ["Axe"], servers: ["Europe"] });
    const custom = await s.agent.post("/api/games").send({ name: "Custom" });

    const responses = await Promise.all([
      register(s, "assets", { referenceId: other.assetId("Axe") }),
      register(s, "assets", { referenceId: "unknown" }),
      register({ ...s, gameId: custom.body.id }, "assets", assetEntry(s)),
      register(s, "servers", { referenceId: other.serverId("Europe") }),
      register(s, "services", { referenceId: s.runescape.serverId("World 301") }),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([422, 422, 422, 422, 422]);
    expect(responses.map(({ body }) => apiErrorSchema.parse(body)).map(({ code, details }) => [code, details])).toEqual(
      Array(5).fill(["INVALID_REFERENCE", { field: "referenceId" }]),
    );
  });

  it("still saves entries retired, or in a game deactivated, after the dialog opened", async () => {
    const s = await setup();

    await s.prisma.referenceGame.updateMany({ data: { active: false } });
    const asset = await register(s, "assets", assetEntry(s, "Old Sword"));
    const server = await register(s, "servers", { referenceId: s.runescape.serverId("Gone") });

    expect([asset.status, server.status]).toEqual([201, 201]);
    expect([asset.body.name, server.body.name]).toEqual(["Old Sword", "Gone"]);
  });

  it("keeps one asset and one category when new registrations race", async () => {
    const s = await setup();

    await s.prisma.category.deleteMany({ where: { name: "Item" } });
    const responses = await Promise.all([1, 2, 3, 4].map(() => register(s, "assets", assetEntry(s))));

    expect(responses.map(({ status }) => status)).toEqual([201, 201, 201, 201]);
    expect(new Set(responses.map(({ body }) => body.id)).size).toBe(1);
    expect(await assets(s)).toHaveLength(1);
    expect(await s.prisma.category.count({ where: { name: "Item" } })).toBe(1);
  });

  it("waits for a competing insert of the same asset and reuses it", async () => {
    const s = await setup();
    const category = await s.prisma.category.findFirstOrThrow({ where: { name: "Item" } });
    let pending: Promise<{ status: number; body: { id: string } }> | undefined;

    const competing = await s.prisma.$transaction(async (tx) => {
      const asset = await tx.asset.create({
        data: {
          userId: category.userId,
          gameId: s.gameId,
          categoryId: category.id,
          name: "Mithril Sword",
          referenceId: s.runescape.assetId("Mithril Sword"),
        },
      });

      pending = register(s, "assets", assetEntry(s)).then(({ status, body }) => ({ status, body }));
      await untilBlocked(s.prisma);

      return asset;
    });
    const response = await pending;

    expect(response?.status).toBe(201);
    expect(response?.body.id).toBe(competing.id);
    expect(await assets(s)).toHaveLength(1);
  });

  it("offers a deleted record again and creates it anew", async () => {
    const s = await setup();
    const first = await register(s, "assets", assetEntry(s));

    expect((await s.agent.delete(`/api/assets/${first.body.id}`)).status).toBe(204);
    const found = await s.agent.get(`/api/reference/games/${s.runescape.id}/assets`).query({ q: "mithril" });
    const second = await register(s, "assets", assetEntry(s));

    expect(found.body.items).toHaveLength(1);
    expect(second.status).toBe(201);
    expect(second.body.id).not.toBe(first.body.id);
  });

  it("creates servers, services, and assets from the game page, returning what already exists", async () => {
    const s = await setup();
    const entries = {
      servers: { referenceId: s.runescape.serverId("World 301") },
      services: { referenceId: s.runescape.serviceId("Slayer task") },
      assets: assetEntry(s),
    };

    for (const [resource, entry] of Object.entries(entries)) {
      const first = await s.agent.post(`/api/${resource}`).send({ gameId: s.gameId, ...entry });
      const again = await s.agent.post(`/api/${resource}`).send({ gameId: s.gameId, ...entry });
      const foreign = await s.agent
        .post(`/api/${resource}`)
        .send({ gameId: s.gameId, ...entry, referenceId: "unknown" });

      expect(first.status).toBe(201);
      expect(first.body.referenceId).toBe(entry.referenceId);
      expect(again.body).toEqual(first.body);
      expect(apiErrorSchema.parse(foreign.body)).toMatchObject({
        code: "INVALID_REFERENCE",
        details: { field: "referenceId" },
      });
    }
  });

  it("hides another user's game", async () => {
    const { app } = await ready;
    const s = await setup();
    const stranger = { ...s, agent: await signUp(app, "stranger@mail.com") };

    expect((await register(stranger, "assets", assetEntry(s))).status).toBe(404);
  });

  it("never changes the user's record when the source renames the entry", async () => {
    const s = await setup();

    await register(s, "assets", assetEntry(s));
    const before = await s.prisma.asset.findMany();
    const curated: CuratedGame = {
      slug: "osrs",
      name: "Old School RuneScape",
      assetCategories: [{ id: "Item", name: "Item", icon: "gem" }],
      serviceCategories: [],
      currencies: [],
      services: [],
    };
    const assets = [{ sourceId: "1", name: "Mithril Sword of Fire", category: "Item" }];

    await loadGame(
      s.prisma,
      createSourceClient(),
      { curated, fetch: async () => ({ assets, servers: [] }) },
      { allowLargeDrop: true },
    );

    expect(
      await s.prisma.referenceAsset.findUniqueOrThrow({ where: { id: s.runescape.assetId("Mithril Sword") } }),
    ).toMatchObject({ name: "Mithril Sword of Fire" });
    expect(await s.prisma.asset.findMany()).toEqual(before);
  });
});

async function untilBlocked(prisma: PrismaService): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const waiting = await prisma.$queryRaw<unknown[]>`
      SELECT 1 FROM pg_stat_activity
      WHERE "datname" = current_database() AND "wait_event_type" = 'Lock' AND "query" LIKE '%asset%'
    `;

    if (waiting.length > 0) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  throw new Error("The competing request never waited");
}
