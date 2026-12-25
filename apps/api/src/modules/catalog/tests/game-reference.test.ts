import { apiErrorSchema, gameSchema, linkedGameSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { type TestAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { insertReferenceGame } from "../../../../test/support/reference.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("linking a game to the reference", () => {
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
      servers: ["Antica"],
      items: [
        { name: "Magic Sword", namePt: "Espada Mágica" },
        { name: "Health Potion", namePt: "Poção" },
        { name: "Mana Potion", namePt: "Poção" },
        { name: "Old Sword", retired: true },
      ],
      services: ["Soul War"],
    });
    const agent = await signUp(app);
    const { id: gameId } = gameSchema.parse((await agent.post("/api/games").send({ name: "My Tibia" })).body);

    return { prisma, tibia, agent, gameId };
  }

  async function addAssets(agent: TestAgent, gameId: string, names: string[]) {
    const [category] = (await agent.get(`/api/categories?gameId=${gameId}`)).body;

    for (const name of names) {
      expect((await agent.post("/api/assets").send({ gameId, categoryId: category.id, name })).status).toBe(201);
    }
  }

  async function records(prisma: PrismaService) {
    const [servers, categories, serviceTypes, assets, services] = await Promise.all([
      prisma.server.findMany(),
      prisma.category.findMany(),
      prisma.serviceType.findMany(),
      prisma.asset.findMany(),
      prisma.service.findMany(),
    ]);

    return [...servers, ...categories, ...serviceTypes, ...assets, ...services].toSorted((a, b) =>
      a.id.localeCompare(b.id),
    );
  }

  const withoutLinks = (rows: Awaited<ReturnType<typeof records>>) =>
    rows.map(({ referenceId: _, updatedAt: __, ...row }) => row);

  const link = (agent: TestAgent, gameId: string, referenceGameId: string) =>
    agent.put(`/api/games/${gameId}/reference`).send({ gameId: referenceGameId });

  it("attaches each kind by exact name in any case and changes nothing else", async () => {
    const { prisma, tibia, agent, gameId } = await setup();
    const [type] = (await agent.get(`/api/service-types?gameId=${gameId}`)).body;

    await agent.post("/api/servers").send({ gameId, name: "antica" });
    await agent.post("/api/services").send({ gameId, serviceTypeId: type.id, name: "SOUL WAR" });
    await addAssets(agent, gameId, ["magic sword", "MSword", "Old Sword"]);
    const before = await records(prisma);

    const response = await link(agent, gameId, tibia.id);
    const after = await records(prisma);
    const linked = after.filter(({ referenceId }) => referenceId !== null).map(({ name }) => name);

    expect(linkedGameSchema.parse(response.body).game).toMatchObject({ name: "My Tibia", referenceId: tibia.id });
    expect(linked.toSorted()).toEqual(
      ["Character", "Currency", "Item", "Level", "Quest", "SOUL WAR", "antica", "magic sword"].toSorted(),
    );
    expect(response.body.attached).toBe(linked.length);
    expect(withoutLinks(after)).toEqual(withoutLinks(before));
  });

  it("attaches nothing when a name matches several entries or several records match one", async () => {
    const { prisma, tibia, agent, gameId } = await setup();

    await addAssets(agent, gameId, ["poção", "Magic Sword", "Espada mágica"]);
    await link(agent, gameId, tibia.id);

    expect((await prisma.asset.findMany()).map(({ referenceId }) => referenceId)).toEqual([null, null, null]);
  });

  it("changes nothing when linked again and refuses another known game", async () => {
    const { prisma, tibia, agent, gameId } = await setup();
    const other = await insertReferenceGame(prisma, { slug: "other", name: "Other" });

    await link(agent, gameId, tibia.id);
    const before = await records(prisma);
    const again = await link(agent, gameId, tibia.id);
    const elsewhere = await link(agent, gameId, other.id);

    expect(again.body).toMatchObject({ game: { referenceId: tibia.id }, attached: 0 });
    expect(elsewhere.status).toBe(409);
    expect(apiErrorSchema.parse(elsewhere.body).code).toBe("CONFLICT");
    expect(await records(prisma)).toEqual(before);
  });

  it("refuses an unknown or deactivated known game", async () => {
    const { prisma, agent, gameId } = await setup();
    const hidden = await insertReferenceGame(prisma, { slug: "hidden", name: "Hidden", active: false });

    for (const id of ["unknown", hidden.id]) {
      const response = await link(agent, gameId, id);

      expect(response.status).toBe(422);
      expect(apiErrorSchema.parse(response.body)).toMatchObject({
        code: "INVALID_REFERENCE",
        details: { field: "gameId" },
      });
    }

    expect((await agent.get(`/api/games/${gameId}`)).body.referenceId).toBeNull();
  });

  it("unlinks one game, keeps its records, and leaves other games linked", async () => {
    const { prisma, tibia, agent, gameId } = await setup();
    const reference = { gameId: tibia.id, serverIds: [tibia.serverId("Antica")], locale: "en-US" };
    const linkedGame = await agent.post("/api/games").send({ name: "Other Tibia", reference });

    await addAssets(agent, gameId, ["Magic Sword"]);
    await link(agent, gameId, tibia.id);
    const before = await records(prisma);
    const response = await agent.delete(`/api/games/${gameId}/reference`);
    const after = await records(prisma);

    expect(response.status).toBe(204);
    expect((await agent.get(`/api/games/${gameId}`)).body.referenceId).toBeNull();
    expect(after.filter((row) => row.gameId === gameId && row.referenceId !== null)).toEqual([]);
    expect(after.filter((row) => row.gameId === linkedGame.body.id)).toEqual(
      before.filter((row) => row.gameId === linkedGame.body.id),
    );
    expect(withoutLinks(after)).toEqual(withoutLinks(before));
  });

  it("hides the game from another user on both routes", async () => {
    const { app } = await ready;
    const { tibia, agent, gameId } = await setup();
    const stranger = await signUp(app, "stranger@mail.com");

    await link(agent, gameId, tibia.id);

    expect((await link(stranger, gameId, tibia.id)).status).toBe(404);
    expect((await stranger.delete(`/api/games/${gameId}/reference`)).status).toBe(404);
    expect((await agent.get(`/api/games/${gameId}`)).body.referenceId).toBe(tibia.id);
  });
});
