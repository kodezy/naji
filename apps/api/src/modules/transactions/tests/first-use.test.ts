import { randomUUID } from "node:crypto";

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

type Setup = { prisma: PrismaService; agent: TestAgent; tibia: ReferenceSeed; gameId: string };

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
    const tibia = await insertReferenceGame(prisma, {
      servers: ["Antica", { name: "Gone", retired: true }],
      items: [
        { name: "Magic Sword", namePt: "Espada Mágica" },
        { name: "Old Sword", retired: true },
        { name: "Gold Coin", category: "Currency" },
      ],
      services: [{ name: "Bestiary", namePt: "Bestiário", category: "Boss" }],
    });
    const agent = await signUp(app);
    const reference = { gameId: tibia.id, serverIds: [], locale: "en-US" };
    const game = gameSchema.parse((await agent.post("/api/games").send({ name: "Tibia", reference })).body);

    return { prisma, agent, tibia, gameId: game.id };
  }

  function itemEntry({ tibia }: Setup, name = "Magic Sword", overrides = {}) {
    return { referenceId: tibia.itemId(name), locale: "en-US", ...overrides };
  }

  function buy({ agent, gameId }: Setup, body: Record<string, unknown>, key: string = randomUUID()) {
    return agent
      .post("/api/transactions")
      .set("Idempotency-Key", key)
      .send({ gameId, type: "BUY", quantity: 1, total: "10.00", occurredOn: "2026-12-01T10:00", ...body });
  }

  function serve({ agent, gameId }: Setup, body: Record<string, unknown>) {
    return agent
      .post("/api/transactions")
      .set("Idempotency-Key", randomUUID())
      .send({
        recordKind: "SERVICE",
        gameId,
        status: "IN_PROGRESS",
        pricing: "FIXED",
        price: "20.00",
        startedAt: "2026-12-01T10:00",
        ...body,
      });
  }

  function swords({ prisma }: Setup) {
    return prisma.asset.findMany({ where: { name: { not: "Gold Coin" } }, include: { category: true } });
  }

  it("creates the asset, server, and links with the trade", async () => {
    const s = await setup();

    const response = await buy(s, {
      newAsset: itemEntry(s, "Magic Sword", { locale: "pt-BR" }),
      newServer: { referenceId: s.tibia.serverId("Antica"), locale: "pt-BR" },
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ asset: { name: "Espada Mágica" }, server: { name: "Antica" } });
    expect(await swords(s)).toMatchObject([
      { referenceId: s.tibia.itemId("Magic Sword"), category: { name: "Item" }, gameId: s.gameId },
    ]);
  });

  it("creates a service in its reference category", async () => {
    const s = await setup();

    const response = await serve(s, {
      newService: { referenceId: s.tibia.serviceId("Bestiary"), locale: "pt-BR" },
      newServer: { referenceId: s.tibia.serverId("Antica"), locale: "pt-BR" },
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      name: "Bestiário",
      serviceType: { name: "Boss" },
      server: { name: "Antica" },
    });
  });

  it("reuses the record by reference after a rename", async () => {
    const s = await setup();
    const first = await buy(s, { newAsset: itemEntry(s) });

    await s.agent.patch(`/api/assets/${first.body.assetId}`).send({ name: "MS" });
    const second = await buy(s, { newAsset: itemEntry(s) });

    expect(second.body.asset).toEqual({ id: first.body.assetId, name: "MS" });
    expect(await swords(s)).toHaveLength(1);
  });

  it("reuses an asset and a server typed by hand in another case and links them", async () => {
    const s = await setup();
    const [category] = await s.prisma.category.findMany({ where: { name: "Character" } });
    const asset = await s.agent
      .post("/api/assets")
      .send({ gameId: s.gameId, categoryId: category?.id, name: "magic SWORD" });
    const server = await s.agent.post("/api/servers").send({ gameId: s.gameId, name: "antica" });

    const response = await buy(s, {
      newAsset: itemEntry(s),
      newServer: { referenceId: s.tibia.serverId("Antica"), locale: "en-US" },
    });

    expect(response.body).toMatchObject({
      asset: { id: asset.body.id, name: "magic SWORD" },
      server: { id: server.body.id, name: "antica" },
    });
    expect(await swords(s)).toMatchObject([
      { referenceId: s.tibia.itemId("Magic Sword"), category: { name: "Character" } },
    ]);
    expect(await s.prisma.server.findMany()).toMatchObject([{ referenceId: s.tibia.serverId("Antica") }]);
  });

  it("puts the asset in the linked category even when it was renamed", async () => {
    const s = await setup();

    await s.prisma.category.updateMany({ where: { name: "Item" }, data: { name: "Gear" } });
    await buy(s, { newAsset: itemEntry(s) });

    expect(await swords(s)).toMatchObject([{ category: { name: "Gear" } }]);
  });

  it("falls back to a category with the same name, then creates it with its icon", async () => {
    const s = await setup();

    await s.prisma.category.deleteMany({ where: { name: "Item" } });
    const typed = await s.agent.post("/api/categories").send({ gameId: s.gameId, name: "ITEM", icon: "sword" });
    await buy(s, { newAsset: itemEntry(s) });

    expect(await swords(s)).toMatchObject([{ categoryId: typed.body.id, category: { name: "ITEM", icon: "sword" } }]);

    await s.prisma.transaction.deleteMany();
    await s.prisma.stock.deleteMany();
    await s.prisma.asset.deleteMany({ where: { name: "Magic Sword" } });
    await s.prisma.category.deleteMany({ where: { name: "ITEM" } });
    await buy(s, { newAsset: itemEntry(s) });

    expect(await swords(s)).toMatchObject([
      { category: { name: "Item", icon: "package", referenceId: s.tibia.categoryId("ASSET", "Item") } },
    ]);
  });

  it("keeps the category the user chose and refuses one of another game", async () => {
    const s = await setup();
    const other = await s.agent.post("/api/games").send({ name: "Other" });
    const categoryIn = async (gameId: string) =>
      (await s.prisma.category.findFirstOrThrow({ where: { gameId, name: "Character" } })).id;

    const refused = await buy(s, {
      newAsset: itemEntry(s, "Magic Sword", { categoryId: await categoryIn(other.body.id) }),
    });

    expect(refused.status).toBe(422);
    expect(await swords(s)).toEqual([]);

    await buy(s, { newAsset: itemEntry(s, "Magic Sword", { categoryId: await categoryIn(s.gameId) }) });

    expect(await swords(s)).toMatchObject([{ category: { name: "Character" } }]);
  });

  it("refuses an entry of another game, an unknown entry, and any entry in a custom game", async () => {
    const s = await setup();
    const other = await insertReferenceGame(s.prisma, { slug: "other", items: ["Axe"], servers: ["Europe"] });
    const custom = await s.agent.post("/api/games").send({ name: "Custom" });
    const assetId = (await buy(s, { newAsset: itemEntry(s) })).body.assetId;
    const service = { referenceId: s.tibia.serverId("Antica"), locale: "en-US" };

    const responses = await Promise.all([
      buy(s, { newAsset: { referenceId: other.itemId("Axe"), locale: "en-US" } }),
      buy(s, { newAsset: { referenceId: "unknown", locale: "en-US" } }),
      buy(s, { gameId: custom.body.id, newAsset: itemEntry(s) }),
      buy(s, { assetId, newServer: { referenceId: other.serverId("Europe"), locale: "en-US" } }),
      serve(s, { newService: service }),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([422, 422, 422, 422, 422]);
    expect(responses.map(({ body }) => apiErrorSchema.parse(body)).map(({ code, details }) => [code, details])).toEqual(
      ["assetId", "assetId", "assetId", "serverId", "serviceId"].map((field) => ["INVALID_REFERENCE", { field }]),
    );
  });

  it("still saves entries retired, or in a game deactivated, after the form opened", async () => {
    const s = await setup();

    await s.prisma.referenceGame.updateMany({ data: { active: false } });
    const response = await buy(s, {
      newAsset: itemEntry(s, "Old Sword"),
      newServer: { referenceId: s.tibia.serverId("Gone"), locale: "en-US" },
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ asset: { name: "Old Sword" }, server: { name: "Gone" } });
  });

  it("creates neither a second trade nor a second asset on a retry", async () => {
    const s = await setup();
    const key = randomUUID();

    const first = await buy(s, { newAsset: itemEntry(s) }, key);
    const retry = await buy(s, { newAsset: itemEntry(s) }, key);

    expect(retry.body).toEqual(first.body);
    expect(await s.prisma.transaction.count()).toBe(1);
    expect(await swords(s)).toHaveLength(1);
  });

  it("leaves no asset, server, or category behind when the trade fails", async () => {
    const s = await setup();

    await s.prisma.category.deleteMany({ where: { name: "Item" } });
    const response = await buy(s, {
      newAsset: itemEntry(s),
      newServer: { referenceId: s.tibia.serverId("Antica"), locale: "en-US" },
      customerId: "unknown",
    });

    expect(response.status).toBe(404);
    expect(await swords(s)).toEqual([]);
    expect(await s.prisma.server.count()).toBe(0);
    expect(await s.prisma.category.count({ where: { name: "Item" } })).toBe(0);
  });

  it("keeps one asset and one category when two new trades race", async () => {
    const s = await setup();

    await s.prisma.category.deleteMany({ where: { name: "Item" } });
    const responses = await Promise.all([1, 2, 3, 4].map(() => buy(s, { newAsset: itemEntry(s) })));

    expect(responses.map(({ status }) => status)).toEqual([201, 201, 201, 201]);
    expect(new Set(responses.map(({ body }) => body.assetId)).size).toBe(1);
    expect(await s.prisma.transaction.count()).toBe(4);
    expect(await swords(s)).toHaveLength(1);
    expect(await s.prisma.category.count({ where: { name: "Item" } })).toBe(1);
  });

  it("waits for a competing insert of the same item and reuses it", async () => {
    const s = await setup();
    const category = await s.prisma.category.findFirstOrThrow({ where: { name: "Item" } });
    let pending: Promise<{ status: number; body: { assetId: string } }> | undefined;

    const competing = await s.prisma.$transaction(async (tx) => {
      const asset = await tx.asset.create({
        data: {
          userId: category.userId,
          gameId: s.gameId,
          categoryId: category.id,
          name: "Magic Sword",
          referenceId: s.tibia.itemId("Magic Sword"),
        },
      });

      pending = buy(s, { newAsset: itemEntry(s) }).then(({ status, body }) => ({ status, body }));
      await untilBlocked(s.prisma);

      return asset;
    });
    const response = await pending;

    expect(response?.status).toBe(201);
    expect(response?.body.assetId).toBe(competing.id);
    expect(await swords(s)).toHaveLength(1);
  });

  it("offers a deleted record again and creates it anew", async () => {
    const s = await setup();
    const create = () => s.agent.post("/api/assets").send({ gameId: s.gameId, ...itemEntry(s) });
    const first = await create();

    expect((await s.agent.delete(`/api/assets/${first.body.id}`)).status).toBe(204);
    const found = await s.agent.get(`/api/reference/games/${s.tibia.id}/items`).query({ q: "magic" });
    const second = await create();

    expect(found.body).toHaveLength(1);
    expect(second.status).toBe(201);
    expect(second.body.id).not.toBe(first.body.id);
  });

  it("creates servers, services, and assets from the game page, returning what already exists", async () => {
    const s = await setup();
    const entries = {
      servers: { referenceId: s.tibia.serverId("Antica"), locale: "en-US" },
      services: { referenceId: s.tibia.serviceId("Bestiary"), locale: "en-US" },
      assets: itemEntry(s),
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

    expect((await buy(stranger, { newAsset: itemEntry(s) })).status).toBe(404);
    expect((await stranger.agent.post("/api/assets").send({ gameId: s.gameId, ...itemEntry(s) })).status).toBe(404);
  });

  it("never changes the user's record when the source renames the entry", async () => {
    const s = await setup();

    await buy(s, { newAsset: itemEntry(s) });
    const before = await s.prisma.asset.findMany();
    const { sources } = await s.prisma.referenceGame.findUniqueOrThrow({ where: { slug: "tibia" } });
    const curated: CuratedGame = {
      slug: "tibia",
      name: "Tibia",
      sources: sources as CuratedGame["sources"],
      assetCategories: [{ id: "Item", name: "Item", icon: "gem" }],
      serviceCategories: [],
      currencies: [],
      services: [],
    };
    const items = [{ sourceId: "1", name: "Magic Sword of Fire", category: "Item" }];

    await loadGame(
      s.prisma,
      createSourceClient(),
      { curated, fetch: async () => ({ items, servers: [] }) },
      { allowLargeDrop: true },
    );

    expect(
      await s.prisma.referenceItem.findUniqueOrThrow({ where: { id: s.tibia.itemId("Magic Sword") } }),
    ).toMatchObject({ name: "Magic Sword of Fire" });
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
