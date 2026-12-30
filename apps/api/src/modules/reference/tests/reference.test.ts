import { referenceAssetPageSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { newAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { insertReferenceGame } from "../../../../test/support/reference.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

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
    const response = await agent.get(`/api/reference/games/${gameId}/assets`).query({ q });

    return referenceAssetPageSchema.parse(response.body).items.map(({ name }) => name);
  }

  it("lists only loaded and active games with their active counts", async () => {
    const { prisma, agent } = await setup();
    const runescape = await insertReferenceGame(prisma, {
      assets: ["Mithril Sword", { name: "Old Sword", retired: true }],
      servers: ["World 301", { name: "Gone", retired: true }],
    });

    await insertReferenceGame(prisma, { slug: "albion", name: "Albion", loaded: false });
    await insertReferenceGame(prisma, { slug: "cs2", name: "Counter-Strike 2", active: false });

    const response = await agent.get("/api/reference/games");

    expect(response.body).toEqual([
      {
        id: runescape.id,
        slug: "osrs",
        name: "Old School RuneScape",
      },
    ]);
  });

  it("lists active servers and services by name", async () => {
    const { prisma, agent } = await setup();
    const runescape = await insertReferenceGame(prisma, {
      servers: ["World 330", "World 301", { name: "Gone", retired: true }],
      services: [{ name: "Boss kill", category: "Boss" }],
    });

    const servers = await agent.get(`/api/reference/games/${runescape.id}/servers`);
    const services = await agent.get(`/api/reference/games/${runescape.id}/services`);

    expect(servers.body).toEqual([
      { id: runescape.serverId("World 301"), name: "World 301" },
      { id: runescape.serverId("World 330"), name: "World 330" },
    ]);
    expect(services.body).toEqual([
      {
        id: runescape.serviceId("Boss kill"),
        name: "Boss kill",
        category: { id: runescape.categoryId("SERVICE", "Boss"), name: "Boss", icon: "skull" },
      },
    ]);
  });

  it.each([
    ["words in any order", "redline ak47", ["AK-47 | Redline (Field-Tested)"]],
    ["punctuation", "ak-47 | red", ["AK-47 | Redline (Field-Tested)"]],
    ["joined punctuation", "field tested", ["AK-47 | Redline (Field-Tested)"]],
    ["accents", "jotunn", ["Jötunn Helm"]],
    ["nothing left after folding", "--", []],
    ["a missing word", "redline awp", []],
  ])("matches %s", async (_case, q, expected) => {
    const { app } = await ready;
    const cs = await insertReferenceGame(app.get(PrismaService), {
      assets: ["AK-47 | Redline (Field-Tested)", "Jötunn Helm"],
    });

    expect(await namesFound(cs.id, q)).toEqual(expected);
  });

  it("orders exact, prefix, word start, then the rest", async () => {
    const { app } = await ready;
    const game = await insertReferenceGame(app.get(PrismaService), {
      assets: ["Broadsword", "Mithril Sword", "Sword of Fire", "Sword", { name: "Sworn Blade", retired: true }],
    });

    expect(await namesFound(game.id, "sword")).toEqual(["Sword", "Sword of Fire", "Mithril Sword", "Broadsword"]);
  });

  it("lists assets by name, then source order, without a search", async () => {
    const { prisma, agent } = await setup();
    const game = await insertReferenceGame(prisma, {
      assets: ["Wand", "Axe", { name: "Gone", retired: true }, "Bow"],
    });

    const response = await agent.get(`/api/reference/games/${game.id}/assets`);
    const page = referenceAssetPageSchema.parse(response.body);

    expect(page.items.map(({ name }) => name)).toEqual(["Axe", "Bow", "Wand"]);
    expect(page.nextPage).toBeNull();
  });

  it("searches from a single letter", async () => {
    const { app } = await ready;
    const game = await insertReferenceGame(app.get(PrismaService), { assets: ["Wand", "Axe"] });

    expect(await namesFound(game.id, "w")).toEqual(["Wand"]);
  });

  it.each([{}, { q: "rune" }])("pages 50 at a time with no repeated or missing name: %o", async (query) => {
    const { prisma, agent } = await setup();
    const names = Array.from({ length: 101 }, (_, index) => `Rune ${String(index).padStart(3, "0")}`);
    const game = await insertReferenceGame(prisma, { assets: names });
    const pages = [];

    for (const page of [1, 2, 3]) {
      const response = await agent.get(`/api/reference/games/${game.id}/assets`).query({ ...query, page });

      pages.push(referenceAssetPageSchema.parse(response.body));
    }

    expect(pages.map(({ items, nextPage }) => [items.length, nextPage])).toEqual([
      [50, 2],
      [50, 3],
      [1, null],
    ]);
    expect(pages.flatMap(({ items }) => items.map(({ name }) => name))).toEqual(names);
  });

  it.each([{ loaded: false }, { active: false }])(
    "answers nothing for a game that is not offered: %o",
    async (state) => {
      const { prisma, agent } = await setup();
      const game = await insertReferenceGame(prisma, { ...state, assets: ["Sword"], servers: ["World 301"] });

      const found = await agent.get(`/api/reference/games/${game.id}/assets`).query({ q: "sword" });
      const servers = await agent.get(`/api/reference/games/${game.id}/servers`);

      expect(found.body).toEqual({ items: [], nextPage: null });
      expect(servers.body).toEqual([]);
    },
  );

  it.each(["servers", "services", "assets?q=sword"])("answers 404 for an unknown game: %s", async (path) => {
    const { agent } = await setup();

    const response = await agent.get(`/api/reference/games/unknown/${path}`);

    expect(response.status).toBe(404);
  });

  it.each([{ page: 0 }, { page: "two" }])("refuses a page that is not a positive number: %o", async (query) => {
    const { prisma, agent } = await setup();
    const game = await insertReferenceGame(prisma);

    const response = await agent.get(`/api/reference/games/${game.id}/assets`).query(query);

    expect(response.status).toBe(400);
  });

  it("requires a session", async () => {
    const { app } = await ready;

    const response = await newAgent(app).get("/api/reference/games");

    expect(response.status).toBe(401);
  });
});
