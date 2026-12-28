import {
  apiErrorSchema,
  assetSchema,
  categorySchema,
  gameSchema,
  serverSchema,
  serviceCategorySchema,
  serviceSchema,
} from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { type TestAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { insertReferenceGame, type ReferenceSeed } from "../../../../test/support/reference.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("creating a game from the reference", () => {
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
      servers: ["Antica", "Secura", { name: "Gone", retired: true }],
      assets: [{ name: "Gold Coin", category: "Currency" }, "Magic Sword"],
      services: [
        { name: "Bestiary", category: "Boss" },
        { name: "Old Quest", retired: true },
      ],
    });

    return { prisma, tibia, agent: await signUp(app) };
  }

  function create(agent: TestAgent, tibia: ReferenceSeed, { name = "Tibia", ...reference }: Record<string, unknown>) {
    return agent.post("/api/games").send({ name, reference: { gameId: tibia.id, ...reference } });
  }

  async function list<T extends z.ZodType>(agent: TestAgent, path: string, schema: T) {
    return z.array(schema).parse((await agent.get(`/api/${path}`)).body);
  }

  async function countRecords(prisma: PrismaService) {
    const counts = await Promise.all([
      prisma.game.count(),
      prisma.server.count(),
      prisma.category.count(),
      prisma.serviceCategory.count(),
      prisma.asset.count(),
      prisma.service.count(),
    ]);

    return counts.reduce((total, count) => total + count, 0);
  }

  it("creates the known categories and service categories, and no server, asset, or service", async () => {
    const { agent, tibia } = await setup();

    const response = await create(agent, tibia, {});
    const game = gameSchema.parse(response.body);
    const categories = await list(agent, "categories", categorySchema);
    const serviceCategories = await list(agent, "service-categories", serviceCategorySchema);

    expect(response.status).toBe(201);
    expect(game).toMatchObject({ name: "Tibia", referenceId: tibia.id });
    expect(categories.map(({ name, icon, referenceId }) => [name, icon, referenceId])).toEqual([
      ["Character", "user-round", tibia.categoryId("ASSET", "Character")],
      ["Currency", "coins", tibia.categoryId("ASSET", "Currency")],
      ["Item", "package", tibia.categoryId("ASSET", "Item")],
    ]);
    expect(serviceCategories.map(({ name, referenceId }) => [name, referenceId])).toEqual(
      ["Boss", "Level", "Quest"].map((name) => [name, tibia.categoryId("SERVICE", name)]),
    );
    expect(await list(agent, "servers", serverSchema)).toEqual([]);
    expect(await list(agent, "assets", assetSchema)).toEqual([]);
    expect(await list(agent, "services", serviceSchema)).toEqual([]);
  });

  it("creates a picked currency and service once, each in its known category", async () => {
    const { agent, tibia } = await setup();
    const { id: gameId } = gameSchema.parse((await create(agent, tibia, {})).body);
    const picks = [
      ["assets", tibia.assetId("Gold Coin")],
      ["services", tibia.serviceId("Bestiary")],
    ];

    for (const [resource, referenceId] of picks) {
      const first = await agent.post(`/api/${resource}`).send({ gameId, referenceId });
      const again = await agent.post(`/api/${resource}`).send({ gameId, referenceId });

      expect(again.body).toEqual(first.body);
    }

    const categories = await list(agent, "categories", categorySchema);
    const serviceCategories = await list(agent, "service-categories", serviceCategorySchema);

    expect(await list(agent, "assets", assetSchema)).toMatchObject([
      { name: "Gold Coin", categoryId: categories.find(({ name }) => name === "Currency")?.id },
    ]);
    expect(await list(agent, "services", serviceSchema)).toMatchObject([
      { name: "Bestiary", serviceCategoryId: serviceCategories.find(({ name }) => name === "Boss")?.id },
    ]);
  });

  it("deletes a new known game without the typed-name flow", async () => {
    const { agent, tibia } = await setup();
    const { id } = gameSchema.parse((await create(agent, tibia, {})).body);

    expect((await agent.delete(`/api/games/${id}`)).status).toBe(204);
    expect(await list(agent, "games", gameSchema)).toEqual([]);
  });

  it("creates nothing when the name is already used in another case", async () => {
    const { prisma, agent, tibia } = await setup();

    await agent.post("/api/games").send({ name: "tibia" });
    const before = await countRecords(prisma);
    const response = await create(agent, tibia, {});

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("DUPLICATE_NAME");
    expect(await countRecords(prisma)).toBe(before);
  });

  it.each([{ active: false }, { loaded: false }, null])("refuses a game that is not offered: %o", async (state) => {
    const { prisma, agent, tibia } = await setup();
    const hidden = state && (await insertReferenceGame(prisma, { slug: "hidden", name: "Hidden", ...state }));

    const response = await create(agent, tibia, { gameId: hidden?.id ?? "unknown" });

    expect(response.status).toBe(422);
    expect(apiErrorSchema.parse(response.body)).toMatchObject({
      code: "INVALID_REFERENCE",
      details: { field: "reference.gameId" },
    });
  });

  it("keeps two games of one reference under different names", async () => {
    const { agent, tibia } = await setup();

    const statuses = [
      (await create(agent, tibia, {})).status,
      (await create(agent, tibia, { name: "Tibia RubinOT" })).status,
    ];

    expect(statuses).toEqual([201, 201]);
    expect((await list(agent, "games", gameSchema)).map(({ referenceId }) => referenceId)).toEqual([
      tibia.id,
      tibia.id,
    ]);
  });

  it("keeps the defaults and no links for a custom game", async () => {
    const { agent } = await setup();

    const response = await agent.post("/api/games").send({ name: "Tibia" });
    const categories = await list(agent, "categories", categorySchema);
    const serviceCategories = await list(agent, "service-categories", serviceCategorySchema);

    expect(gameSchema.parse(response.body).referenceId).toBeNull();
    expect(categories.map(({ name }) => name)).toEqual(["Character", "Currency", "Item"]);
    expect(serviceCategories.map(({ name }) => name)).toEqual(["Intermediary", "Level", "Quest", "Skill"]);
    expect([...categories, ...serviceCategories].every(({ referenceId }) => referenceId === null)).toBe(true);
    expect(await list(agent, "assets", assetSchema)).toEqual([]);
  });
});
