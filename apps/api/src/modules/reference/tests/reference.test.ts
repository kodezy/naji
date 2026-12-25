import { referenceItemSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { newAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { insertReferenceGame } from "../../../../test/support/reference.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const items = z.array(referenceItemSchema);

describe("reference catalog reads", () => {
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

    return { prisma: app.get(PrismaService), agent: await signUp(app) };
  }

  async function namesFound(gameId: string, q: string) {
    const { app } = await ready;
    const agent = await signUp(app, `${encodeURIComponent(q).replace(/%/g, "")}@mail.com`);
    const response = await agent.get(`/api/reference/games/${gameId}/items`).query({ q });

    return items.parse(response.body).map(({ names }) => names["en-US"]);
  }

  it("lists only loaded and active games with their active counts", async () => {
    const { prisma, agent } = await setup();
    const tibia = await insertReferenceGame(prisma, {
      items: ["Magic Sword", { name: "Old Sword", retired: true }],
      servers: ["Antica", { name: "Gone", retired: true }],
    });

    await insertReferenceGame(prisma, { slug: "albion", name: "Albion", loaded: false });
    await insertReferenceGame(prisma, { slug: "cs2", name: "Counter-Strike 2", active: false });

    const response = await agent.get("/api/reference/games");

    expect(response.body).toEqual([
      {
        id: tibia.id,
        slug: "tibia",
        names: { "en-US": "Tibia", "pt-BR": null },
        sources: [{ name: "TibiaWiki", url: "https://tibia.fandom.com" }],
        itemCount: 1,
        serverCount: 1,
      },
    ]);
  });

  it("lists active servers and services by name", async () => {
    const { prisma, agent } = await setup();
    const tibia = await insertReferenceGame(prisma, {
      servers: ["Secura", "Antica", { name: "Gone", retired: true }],
      services: [{ name: "Boss kill", namePt: "Matar boss", category: "Boss" }],
    });

    const servers = await agent.get(`/api/reference/games/${tibia.id}/servers`);
    const services = await agent.get(`/api/reference/games/${tibia.id}/services`);

    expect(servers.body).toEqual([
      { id: tibia.serverId("Antica"), name: "Antica" },
      { id: tibia.serverId("Secura"), name: "Secura" },
    ]);
    expect(services.body).toEqual([
      {
        id: tibia.serviceId("Boss kill"),
        names: { "en-US": "Boss kill", "pt-BR": "Matar boss" },
        category: { id: tibia.categoryId("SERVICE", "Boss"), name: "Boss", icon: "skull" },
      },
    ]);
  });

  it.each([
    ["words in any order", "redline ak47", ["AK-47 | Redline (Field-Tested)"]],
    ["punctuation", "ak-47 | red", ["AK-47 | Redline (Field-Tested)"]],
    ["joined punctuation", "field tested", ["AK-47 | Redline (Field-Tested)"]],
    ["accents", "pocao", ["Health Potion"]],
    ["the other language", "poção de vida", ["Health Potion"]],
    ["nothing left after folding", "--", []],
    ["a missing word", "redline awp", []],
  ])("matches %s", async (_case, q, expected) => {
    const { app } = await ready;
    const cs = await insertReferenceGame(app.get(PrismaService), {
      items: ["AK-47 | Redline (Field-Tested)", { name: "Health Potion", namePt: "Poção de Vida" }],
    });

    expect(await namesFound(cs.id, q)).toEqual(expected);
  });

  it("orders exact, prefix, word start, then the rest", async () => {
    const { app } = await ready;
    const game = await insertReferenceGame(app.get(PrismaService), {
      items: ["Broadsword", "Magic Sword", "Sword of Fire", "Sword", { name: "Sworn Blade", retired: true }],
    });

    expect(await namesFound(game.id, "sword")).toEqual(["Sword", "Sword of Fire", "Magic Sword", "Broadsword"]);
  });

  it("returns 20 items at most", async () => {
    const { app } = await ready;
    const game = await insertReferenceGame(app.get(PrismaService), {
      items: Array.from({ length: 25 }, (_, index) => `Rune ${index}`),
    });

    expect(await namesFound(game.id, "rune")).toHaveLength(20);
  });

  it.each([{ loaded: false }, { active: false }])(
    "answers nothing for a game that is not offered: %o",
    async (state) => {
      const { prisma, agent } = await setup();
      const game = await insertReferenceGame(prisma, { ...state, items: ["Sword"], servers: ["Antica"] });

      const found = await agent.get(`/api/reference/games/${game.id}/items`).query({ q: "sword" });
      const servers = await agent.get(`/api/reference/games/${game.id}/servers`);

      expect(found.body).toEqual([]);
      expect(servers.body).toEqual([]);
    },
  );

  it.each(["servers", "services", "items?q=sword"])("answers 404 for an unknown game: %s", async (path) => {
    const { agent } = await setup();

    const response = await agent.get(`/api/reference/games/unknown/${path}`);

    expect(response.status).toBe(404);
  });

  it("requires a search of at least 2 characters", async () => {
    const { prisma, agent } = await setup();
    const game = await insertReferenceGame(prisma);

    const response = await agent.get(`/api/reference/games/${game.id}/items`).query({ q: " a " });

    expect(response.status).toBe(400);
  });

  it("requires a session", async () => {
    const { app } = await ready;

    const response = await newAgent(app).get("/api/reference/games");

    expect(response.status).toBe(401);
  });
});
