import {
  accountSchema,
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
import { queueBehind } from "../../../../test/support/locks.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("catalog", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function signedUp(email = "player@mail.com"): Promise<TestAgent> {
    const { app } = await ready;

    return signUp(app, email);
  }

  async function createGame(agent: TestAgent, name = "RuneScape") {
    const response = await agent.post("/api/games").send({ name });

    expect(response.status).toBe(201);

    return gameSchema.parse(response.body);
  }

  async function categoriesOf(agent: TestAgent, gameId: string) {
    const response = await agent.get(`/api/categories?gameId=${gameId}`);

    expect(response.status).toBe(200);

    return z.array(categorySchema).parse(response.body);
  }

  async function categoryId(agent: TestAgent, gameId: string, name = "Item"): Promise<string> {
    const found = (await categoriesOf(agent, gameId)).find((category) => category.name === name);

    if (!found) {
      throw new Error(`No ${name} category`);
    }

    return found.id;
  }

  it("gives a new game the default categories and none to a user without a game", async () => {
    const agent = await signedUp();
    const before = await agent.get("/api/categories");
    const game = await createGame(agent);

    expect(before.body).toEqual([]);
    expect(
      (await categoriesOf(agent, game.id)).map(({ name, icon, gameId }) => `${gameId}:${name}:${icon}`).sort(),
    ).toEqual([`${game.id}:Character:user-round`, `${game.id}:Currency:coins`, `${game.id}:Item:package`]);
  });

  it("stores a category icon, defaulting to tag", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const plain = categorySchema.parse(
      (await agent.post("/api/categories").send({ gameId: game.id, name: "Mounts" })).body,
    );
    const potions = categorySchema.parse(
      (await agent.post("/api/categories").send({ gameId: game.id, name: "Potions", icon: "flask-conical" })).body,
    );
    const renamed = await agent.patch(`/api/categories/${potions.id}`).send({ name: "Elixirs" });
    const restyled = await agent.patch(`/api/categories/${plain.id}`).send({ icon: "paw-print" });

    expect(plain).toMatchObject({ gameId: game.id, icon: "tag" });
    expect(potions.icon).toBe("flask-conical");
    expect(categorySchema.parse(renamed.body)).toMatchObject({ name: "Elixirs", icon: "flask-conical" });
    expect(categorySchema.parse(restyled.body)).toMatchObject({ name: "Mounts", icon: "paw-print" });
  });

  it("rejects an icon outside the curated set", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const created = await agent.post("/api/categories").send({ gameId: game.id, name: "Mounts", icon: "rocket" });
    const empty = await agent.patch(`/api/categories/${await categoryId(agent, game.id)}`).send({});

    expect(created.status).toBe(400);
    expect(empty.status).toBe(400);
  });

  it("creates and lists games, accounts, servers, and assets", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const other = await createGame(agent, "Ragnarok");
    const itemId = await categoryId(agent, game.id);

    const account = await agent.post("/api/accounts").send({ gameId: game.id, name: "Main" });
    const otherAccount = await agent.post("/api/accounts").send({ gameId: other.id, name: "Main" });
    const server = await agent.post("/api/servers").send({ gameId: game.id, name: "World 301" });
    const asset = await agent.post("/api/assets").send({ gameId: game.id, categoryId: itemId, name: "Mithril Sword" });
    await agent.post("/api/assets").send({ gameId: game.id, categoryId: itemId, name: "Plate Armor" });

    expect(account.status).toBe(201);
    expect(otherAccount.status).toBe(201);
    expect(server.status).toBe(201);
    expect(asset.status).toBe(201);
    expect(assetSchema.parse(asset.body)).toMatchObject({ name: "Mithril Sword", categoryId: itemId });

    const games = await agent.get("/api/games");
    const accounts = await agent.get(`/api/accounts?gameId=${game.id}`);
    const servers = await agent.get(`/api/servers?gameId=${game.id}`);
    const assets = await agent.get(`/api/assets?gameId=${game.id}&q=SWORD`);

    expect(z.array(gameSchema).parse(games.body)).toHaveLength(2);
    expect(z.array(accountSchema).parse(accounts.body)).toHaveLength(1);
    expect(z.array(serverSchema).parse(servers.body)).toHaveLength(1);
    expect(
      z
        .array(assetSchema)
        .parse(assets.body)
        .map(({ name }) => name),
    ).toEqual(["Mithril Sword"]);
  });

  it("scopes server names by game and server access by user", async () => {
    const owner = await signedUp("owner@mail.com");
    const intruder = await signedUp("intruder@mail.com");
    const game = await createGame(owner);
    const other = await createGame(owner, "Ragnarok");
    const input = { gameId: game.id, name: "World 301" };
    const created = await owner.post("/api/servers").send(input);

    expect(created.status).toBe(201);
    const server = serverSchema.parse(created.body);
    const path = `/api/servers/${server.id}`;
    const duplicate = await owner.post("/api/servers").send(input);
    expect(duplicate.status).toBe(409);
    expect(apiErrorSchema.parse(duplicate.body).code).toBe("DUPLICATE_NAME");
    expect((await owner.post("/api/servers").send({ ...input, gameId: other.id })).status).toBe(201);
    expect((await owner.get(`/api/servers?gameId=${game.id}`)).body).toEqual([server]);
    expect((await owner.get(path)).body).toEqual(server);

    expect((await intruder.get(`/api/servers?gameId=${game.id}`)).body).toEqual([]);
    expect((await intruder.get(path)).status).toBe(404);
    expect((await intruder.patch(path).send({ name: "World 330" })).status).toBe(404);
    expect((await intruder.delete(path)).status).toBe(404);

    const renamed = await owner.patch(path).send({ name: "World 330" });
    expect(renamed.status).toBe(200);
    expect(renamed.body).toEqual({ ...server, name: "World 330" });
    expect((await owner.delete(path)).status).toBe(204);
    expect((await owner.get(path)).status).toBe(404);
  });

  it("renames records", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const response = await agent.patch(`/api/games/${game.id}`).send({ name: "RuneScape Classic" });

    expect(response.status).toBe(200);
    expect(gameSchema.parse(response.body).name).toBe("RuneScape Classic");
  });

  it("rejects a duplicate game name", async () => {
    const agent = await signedUp();

    await createGame(agent);
    const response = await agent.post("/api/games").send({ name: "RuneScape" });

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("DUPLICATE_NAME");
  });

  it("rejects a game name that differs only by letter case", async () => {
    const agent = await signedUp();

    await createGame(agent);
    const response = await agent.post("/api/games").send({ name: "rUNESCAPE" });

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("DUPLICATE_NAME");
  });

  it("allows renaming a game when only the letter case changes", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const response = await agent.patch(`/api/games/${game.id}`).send({ name: "RUNESCAPE" });

    expect(response.status).toBe(200);
    expect(gameSchema.parse(response.body).name).toBe("RUNESCAPE");
  });

  it("rejects deleting a game that has accounts", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    await agent.post("/api/accounts").send({ gameId: game.id, name: "Main" });
    const response = await agent.delete(`/api/games/${game.id}`);

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("IN_USE");
  });

  it("deletes an unused game", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);

    expect((await agent.delete(`/api/games/${game.id}`)).status).toBe(204);
    expect((await agent.get(`/api/games/${game.id}`)).status).toBe(404);
  });

  it("keeps each game's categories separate", async () => {
    const agent = await signedUp();
    const runescape = await createGame(agent);
    const ragnarok = await createGame(agent, "Ragnarok");
    const runescapeItem = await categoryId(agent, runescape.id);
    const ragnarokItem = await categoryId(agent, ragnarok.id);

    expect(runescapeItem).not.toBe(ragnarokItem);
    expect((await categoriesOf(agent, runescape.id)).every((category) => category.gameId === runescape.id)).toBe(true);
  });

  it("rejects an asset whose category belongs to another game", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const other = await createGame(agent, "Ragnarok");
    const foreign = await categoryId(agent, other.id);
    const response = await agent.post("/api/assets").send({ gameId: game.id, categoryId: foreign, name: "Silver" });

    expect(response.status).toBe(422);
    expect(apiErrorSchema.parse(response.body).code).toBe("INVALID_REFERENCE");
  });

  it("uses trimmed, case-insensitive asset names within each game", async () => {
    const owner = await signedUp();
    const anotherUser = await signedUp("another@mail.com");
    const game = await createGame(owner);
    const otherGame = await createGame(owner, "Ragnarok");
    const anotherUsersGame = await createGame(anotherUser);
    const input = { gameId: game.id, categoryId: await categoryId(owner, game.id), name: "  Épée  " };
    const created = await owner.post("/api/assets").send(input);

    expect(created.status).toBe(201);
    const asset = assetSchema.parse(created.body);
    expect(asset.name).toBe("Épée");

    const duplicate = await owner.post("/api/assets").send({ ...input, name: "  éPÉE " });
    expect(duplicate.status).toBe(409);
    expect(apiErrorSchema.parse(duplicate.body).code).toBe("DUPLICATE_NAME");

    for (const [agent, scope] of [
      [owner, otherGame],
      [anotherUser, anotherUsersGame],
    ] as const) {
      const response = await agent.post("/api/assets").send({
        gameId: scope.id,
        categoryId: await categoryId(agent, scope.id),
        name: "épée",
      });

      expect(response.status).toBe(201);
    }

    const caseOnly = await owner.patch(`/api/assets/${asset.id}`).send({ name: " ÉPÉE " });
    expect(caseOnly.status).toBe(200);
    expect(assetSchema.parse(caseOnly.body)).toEqual({ ...asset, name: "ÉPÉE" });

    const distinct = await owner.post("/api/assets").send({ ...input, name: "Shield" });
    const distinctAsset = assetSchema.parse(distinct.body);
    const conflictingRename = await owner.patch(`/api/assets/${distinctAsset.id}`).send({ name: "épée" });

    expect(conflictingRename.status).toBe(409);
    expect(apiErrorSchema.parse(conflictingRename.body).code).toBe("DUPLICATE_NAME");
    expect(assetSchema.parse((await owner.get(`/api/assets/${distinctAsset.id}`)).body)).toEqual(distinctAsset);
  });

  it.each(["servers", "categories"])("uses case-insensitive names for %s within each game", async (resource) => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const otherGame = await createGame(agent, "Ragnarok");
    const create = (gameId: string, name: string) => agent.post(`/api/${resource}`).send({ gameId, name });
    const world301 = await create(game.id, "World 301");
    const world330 = await create(game.id, "World 330");

    const duplicate = await create(game.id, " wORLD 301 ");
    const clash = await agent.patch(`/api/${resource}/${world330.body.id}`).send({ name: "world 301" });
    const ownCase = await agent.patch(`/api/${resource}/${world301.body.id}`).send({ name: "WORLD 301" });
    const elsewhere = await create(otherGame.id, "world 301");

    for (const refused of [duplicate, clash]) {
      expect(refused.status).toBe(409);
      expect(apiErrorSchema.parse(refused.body).code).toBe("DUPLICATE_NAME");
    }

    expect([ownCase.status, ownCase.body.name]).toEqual([200, "WORLD 301"]);
    expect(elsewhere.status).toBe(201);
  });

  it("rejects deleting a category that has assets", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const itemId = await categoryId(agent, game.id);

    await agent.post("/api/assets").send({ gameId: game.id, categoryId: itemId, name: "Mithril Sword" });
    const response = await agent.delete(`/api/categories/${itemId}`);

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("IN_USE");
  });

  describe.each([
    { path: "categories", records: "assets", field: "categoryId" },
    { path: "service-categories", records: "services", field: "serviceCategoryId" },
  ])("deleting one of the $path with a destination", ({ path, records, field }) => {
    async function setup() {
      const agent = await signedUp();
      const game = await createGame(agent);
      const create = async (resource: string, body: object) => {
        const response = await agent.post(`/api/${resource}`).send({ gameId: game.id, ...body });

        expect(response.status).toBe(201);

        return String(response.body.id);
      };
      const source = await create(path, { name: "Old" });
      const destination = await create(path, { name: "New" });
      const first = await create(records, { name: "First", [field]: source });
      const second = await create(records, { name: "Second", [field]: source });
      const categoryOf = async (id: string) => (await agent.get(`/api/${records}/${id}`)).body[field];

      return { agent, gameId: game.id, source, destination, first, second, categoryOf };
    }

    it("moves every record and deletes the category", async () => {
      const { agent, source, destination, first, second, categoryOf } = await setup();

      const response = await agent.delete(`/api/${path}/${source}?moveTo=${destination}`);

      expect(response.status).toBe(204);
      expect(await categoryOf(first)).toBe(destination);
      expect(await categoryOf(second)).toBe(destination);
      expect((await agent.get(`/api/${path}/${source}`)).status).toBe(404);
    });

    it("refuses a destination that is the category itself, missing, or of another game", async () => {
      const { agent, source, first, categoryOf } = await setup();
      const otherGame = await createGame(agent, "Ragnarok");
      const elsewhere = await agent.post(`/api/${path}`).send({ gameId: otherGame.id, name: "New" });

      for (const moveTo of [source, "missing", elsewhere.body.id]) {
        const response = await agent.delete(`/api/${path}/${source}?moveTo=${moveTo}`);

        expect(response.status).toBe(422);
        expect(apiErrorSchema.parse(response.body)).toMatchObject({
          code: "INVALID_REFERENCE",
          details: { field: "moveTo" },
        });
      }

      expect(await categoryOf(first)).toBe(source);
    });

    it("waits for a record being created in the category and moves it too", async () => {
      const { app } = await ready;
      const prisma = app.get(PrismaService);
      const { agent, gameId, source, destination } = await setup();
      const { userId } = await prisma.game.findUniqueOrThrow({ where: { id: gameId } });
      const scope = { userId, gameId, name: "Late" };

      const [response] = await queueBehind(
        prisma,
        (tx) =>
          records === "assets"
            ? tx.asset.create({ data: { ...scope, categoryId: source } })
            : tx.service.create({ data: { ...scope, serviceCategoryId: source } }),
        [() => agent.delete(`/api/${path}/${source}?moveTo=${destination}`)],
      );
      const list = (await agent.get(`/api/${records}?gameId=${gameId}`)).body as Record<string, string>[];

      expect(response?.status).toBe(204);
      expect(list.map((record) => [record.name, record[field]])).toEqual([
        ["First", destination],
        ["Late", destination],
        ["Second", destination],
      ]);
    });

    it("lets one of two deletes that move into each other win and refuses the other", async () => {
      const { app } = await ready;
      const { agent, gameId, source, destination, first, categoryOf } = await setup();

      const responses = await queueBehind(
        app.get(PrismaService),
        (tx) => tx.$queryRaw`SELECT "id" FROM "game" WHERE "id" = ${gameId} FOR UPDATE`,
        [
          () => agent.delete(`/api/${path}/${source}?moveTo=${destination}`),
          () => agent.delete(`/api/${path}/${destination}?moveTo=${source}`),
        ],
      );

      expect(responses.map(({ status }) => status)).toEqual([204, 422]);
      expect(await categoryOf(first)).toBe(destination);
    });

    it("hides the category from another user and refuses their category as a destination", async () => {
      const { agent, source, destination, first, categoryOf } = await setup();
      const intruder = await signedUp("intruder@mail.com");
      const theirGame = await createGame(intruder);
      const theirs = await intruder.post(`/api/${path}`).send({ gameId: theirGame.id, name: "Theirs" });

      expect((await intruder.delete(`/api/${path}/${source}?moveTo=${destination}`)).status).toBe(404);
      expect((await agent.delete(`/api/${path}/${source}?moveTo=${theirs.body.id}`)).status).toBe(422);
      expect(await categoryOf(first)).toBe(source);
    });
  });

  it("rejects an account for a game that is not the user's", async () => {
    const owner = await signedUp("owner@mail.com");
    const intruder = await signedUp("intruder@mail.com");
    const game = await createGame(owner);
    const response = await intruder.post("/api/accounts").send({ gameId: game.id, name: "Main" });

    expect(response.status).toBe(404);
    expect(apiErrorSchema.parse(response.body).code).toBe("NOT_FOUND");
  });

  it("answers 404 for an id with a null character", async () => {
    const agent = await signedUp();

    expect((await agent.get("/api/games/a%00b")).status).toBe(404);
  });

  it("answers 404, not 500, when the same game is deleted twice at once", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const responses = await Promise.all(Array.from({ length: 6 }, () => agent.delete(`/api/games/${game.id}`)));

    expect(responses.map(({ status }) => status).sort()).toEqual([204, 404, 404, 404, 404, 404]);
  });

  it("matches % and _ literally in the asset search", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const itemId = await categoryId(agent, game.id);

    for (const name of ["Sword", "Potion 50%", "Blue_Gem"]) {
      await agent.post("/api/assets").send({ gameId: game.id, categoryId: itemId, name });
    }

    const search = async (q: string) =>
      assetSchema
        .array()
        .parse((await agent.get(`/api/assets?q=${encodeURIComponent(q)}`)).body)
        .map(({ name }) => name);

    expect(await search("%")).toEqual(["Potion 50%"]);
    expect(await search("_")).toEqual(["Blue_Gem"]);
    expect(await search("\\")).toEqual([]);
    expect(await search("swo")).toEqual(["Sword"]);
  });

  it("isolates records between users", async () => {
    const owner = await signedUp("owner@mail.com");
    const intruder = await signedUp("intruder@mail.com");
    const game = await createGame(owner);

    expect((await intruder.get(`/api/games/${game.id}`)).status).toBe(404);
    expect((await intruder.patch(`/api/games/${game.id}`).send({ name: "X" })).status).toBe(404);
    expect((await intruder.delete(`/api/games/${game.id}`)).status).toBe(404);
    expect(z.array(gameSchema).parse((await intruder.get("/api/games")).body)).toEqual([]);
  });

  it("rejects gameId on an asset update", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const itemId = await categoryId(agent, game.id);
    const asset = assetSchema.parse(
      (await agent.post("/api/assets").send({ gameId: game.id, categoryId: itemId, name: "Mithril Sword" })).body,
    );
    const response = await agent.patch(`/api/assets/${asset.id}`).send({ gameId: game.id, name: "Sword" });

    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(response.body).code).toBe("VALIDATION_ERROR");
  });

  describe("service categories", () => {
    async function serviceCategoriesOf(agent: TestAgent, gameId: string) {
      const response = await agent.get(`/api/service-categories?gameId=${gameId}`);

      expect(response.status).toBe(200);

      return z.array(serviceCategorySchema).parse(response.body);
    }

    it("gives every new game Level, Quest, Skill and Intermediary with icons, and none to another game's list", async () => {
      const agent = await signedUp();
      const first = await createGame(agent);
      const second = await createGame(agent, "RuneLand");

      for (const game of [first, second]) {
        expect((await serviceCategoriesOf(agent, game.id)).map(({ name, gameId }) => `${gameId}:${name}`)).toEqual([
          `${game.id}:Intermediary`,
          `${game.id}:Level`,
          `${game.id}:Quest`,
          `${game.id}:Skill`,
        ]);
      }

      expect((await serviceCategoriesOf(agent, first.id)).map(({ icon }) => icon)).toEqual([
        "handshake",
        "trending-up",
        "scroll-text",
        "wand-sparkles",
      ]);
      expect(z.array(serviceCategorySchema).parse((await agent.get("/api/service-categories")).body)).toHaveLength(8);
    });

    it("stores the icon on create, defaults it to tag, and changes it alone", async () => {
      const agent = await signedUp();
      const game = await createGame(agent);
      const plain = serviceCategorySchema.parse(
        (await agent.post("/api/service-categories").send({ gameId: game.id, name: "Raid" })).body,
      );
      const iconic = serviceCategorySchema.parse(
        (await agent.post("/api/service-categories").send({ gameId: game.id, name: "Boss", icon: "skull" })).body,
      );
      const changed = await agent.patch(`/api/service-categories/${plain.id}`).send({ icon: "flame" });
      const invalid = await agent.patch(`/api/service-categories/${plain.id}`).send({ icon: "nope" });
      const empty = await agent.patch(`/api/service-categories/${plain.id}`).send({});

      expect([plain.icon, iconic.icon]).toEqual(["tag", "skull"]);
      expect(serviceCategorySchema.parse(changed.body)).toMatchObject({ name: "Raid", icon: "flame" });
      expect(invalid.status).toBe(400);
      expect(empty.status).toBe(400);
    });

    it("creates and renames a category, refusing a name already used in the game in any case", async () => {
      const agent = await signedUp();
      const game = await createGame(agent);
      const other = await createGame(agent, "RuneLand");
      const created = serviceCategorySchema.parse(
        (await agent.post("/api/service-categories").send({ gameId: game.id, name: " Raid " })).body,
      );
      const renamed = await agent.patch(`/api/service-categories/${created.id}`).send({ name: "Boss run" });
      const level = (await serviceCategoriesOf(agent, game.id)).find(({ name }) => name === "Level");
      const duplicate = await agent.post("/api/service-categories").send({ gameId: game.id, name: "lEVEL" });
      const clash = await agent.patch(`/api/service-categories/${created.id}`).send({ name: "quest" });
      const elsewhere = await agent.post("/api/service-categories").send({ gameId: other.id, name: "Boss run" });
      const inDefault = await agent.patch(`/api/service-categories/${level?.id}`).send({ name: "Dungeon" });

      expect(created.name).toBe("Raid");
      expect(serviceCategorySchema.parse(renamed.body).name).toBe("Boss run");
      expect(duplicate.status).toBe(409);
      expect(apiErrorSchema.parse(duplicate.body).code).toBe("DUPLICATE_NAME");
      expect(clash.status).toBe(409);
      expect(elsewhere.status).toBe(201);
      expect(serviceCategorySchema.parse(inDefault.body).name).toBe("Dungeon");
    });

    it("deletes an unused category and refuses one a service references", async () => {
      const agent = await signedUp();
      const game = await createGame(agent);
      const [, level, other] = await serviceCategoriesOf(agent, game.id);
      const service = await agent
        .post("/api/services")
        .send({ gameId: game.id, serviceCategoryId: level?.id, name: "Night run" });
      const blocked = await agent.delete(`/api/service-categories/${level?.id}`);
      const released = await agent.delete(`/api/service-categories/${other?.id}`);

      expect(service.status).toBe(201);
      expect(blocked.status).toBe(409);
      expect(apiErrorSchema.parse(blocked.body).code).toBe("IN_USE");
      expect(released.status).toBe(204);
      expect(await serviceCategoriesOf(agent, game.id)).toHaveLength(3);
    });

    it("validates the game and keeps categories private to their owner", async () => {
      const agent = await signedUp();
      const intruder = await signedUp("intruder@mail.com");
      const game = await createGame(agent);
      const [level] = await serviceCategoriesOf(agent, game.id);

      expect((await agent.post("/api/service-categories").send({ gameId: "missing", name: "Raid" })).status).toBe(404);
      expect((await intruder.post("/api/service-categories").send({ gameId: game.id, name: "Raid" })).status).toBe(404);
      expect((await intruder.get(`/api/service-categories/${level?.id}`)).status).toBe(404);
      expect((await intruder.patch(`/api/service-categories/${level?.id}`).send({ name: "X" })).status).toBe(404);
      expect((await intruder.delete(`/api/service-categories/${level?.id}`)).status).toBe(404);
      expect(await serviceCategoriesOf(intruder, game.id)).toEqual([]);
    });

    it("lets a game with only default service categories be deleted but not one with a service", async () => {
      const agent = await signedUp();
      const empty = await createGame(agent);
      const used = await createGame(agent, "RuneLand");
      const [level] = await serviceCategoriesOf(agent, used.id);

      await agent.post("/api/services").send({ gameId: used.id, serviceCategoryId: level?.id, name: "Night run" });

      expect((await agent.delete(`/api/games/${used.id}`)).status).toBe(409);
      expect((await agent.delete(`/api/games/${empty.id}`)).status).toBe(204);
    });
  });

  describe("services", () => {
    async function setup() {
      const agent = await signedUp();
      const game = await createGame(agent);
      const [level, quest] = z
        .array(serviceCategorySchema)
        .parse((await agent.get(`/api/service-categories?gameId=${game.id}`)).body);

      return { agent, game, level, quest };
    }

    it("creates a service in a category of the game and lists it by game", async () => {
      const { agent, game, level } = await setup();
      const other = await createGame(agent, "RuneLand");
      const created = await agent
        .post("/api/services")
        .send({ gameId: game.id, serviceCategoryId: level?.id, name: " Night run " });
      const listed = z.array(serviceSchema).parse((await agent.get(`/api/services?gameId=${game.id}`)).body);
      const elsewhere = z.array(serviceSchema).parse((await agent.get(`/api/services?gameId=${other.id}`)).body);

      expect(created.status).toBe(201);
      expect(serviceSchema.parse(created.body)).toMatchObject({ name: "Night run", serviceCategoryId: level?.id });
      expect(listed).toHaveLength(1);
      expect(elsewhere).toEqual([]);
    });

    it("refuses a name already used in the game in any case but allows it in another game", async () => {
      const { agent, game, level } = await setup();
      const other = await createGame(agent, "RuneLand");
      const [otherLevel] = z
        .array(serviceCategorySchema)
        .parse((await agent.get(`/api/service-categories?gameId=${other.id}`)).body);

      await agent.post("/api/services").send({ gameId: game.id, serviceCategoryId: level?.id, name: "Night run" });

      const duplicate = await agent
        .post("/api/services")
        .send({ gameId: game.id, serviceCategoryId: level?.id, name: "night RUN" });
      const elsewhere = await agent
        .post("/api/services")
        .send({ gameId: other.id, serviceCategoryId: otherLevel?.id, name: "Night run" });

      expect(duplicate.status).toBe(409);
      expect(apiErrorSchema.parse(duplicate.body).code).toBe("DUPLICATE_NAME");
      expect(elsewhere.status).toBe(201);
    });

    it("refuses a category of another game", async () => {
      const { agent, game } = await setup();
      const other = await createGame(agent, "RuneLand");
      const [otherLevel] = z
        .array(serviceCategorySchema)
        .parse((await agent.get(`/api/service-categories?gameId=${other.id}`)).body);
      const response = await agent
        .post("/api/services")
        .send({ gameId: game.id, serviceCategoryId: otherLevel?.id, name: "Night run" });

      expect(response.status).toBe(422);
      expect(apiErrorSchema.parse(response.body).code).toBe("INVALID_REFERENCE");
    });

    it("renames a service and moves it to another category of its game", async () => {
      const { agent, game, level, quest } = await setup();
      const created = serviceSchema.parse(
        (await agent.post("/api/services").send({ gameId: game.id, serviceCategoryId: level?.id, name: "Night run" }))
          .body,
      );
      const renamed = await agent.patch(`/api/services/${created.id}`).send({ name: "Dawn run" });
      const moved = await agent.patch(`/api/services/${created.id}`).send({ serviceCategoryId: quest?.id });

      expect(serviceSchema.parse(renamed.body).name).toBe("Dawn run");
      expect(serviceSchema.parse(moved.body)).toMatchObject({ name: "Dawn run", serviceCategoryId: quest?.id });
    });

    it("deletes an unused service and refuses one a transaction uses", async () => {
      const { agent, game, level } = await setup();
      const [used, unused] = await Promise.all(
        ["Night run", "Dawn run"].map(async (name) =>
          serviceSchema.parse(
            (await agent.post("/api/services").send({ gameId: game.id, serviceCategoryId: level?.id, name })).body,
          ),
        ),
      );
      const recorded = await agent
        .post("/api/transactions")
        .set("Idempotency-Key", "7d3f6a52-1c4e-4b8a-9f21-5e6d7c8b9a01")
        .send({
          recordKind: "SERVICE",
          gameId: game.id,
          serviceId: used?.id,
          status: "IN_PROGRESS",
          pricing: "FIXED",
          price: "10.00",
          startedAt: "2026-11-30T09:00",
        });
      const blocked = await agent.delete(`/api/services/${used?.id}`);
      const released = await agent.delete(`/api/services/${unused?.id}`);

      expect(recorded.status).toBe(201);
      expect(blocked.status).toBe(409);
      expect(apiErrorSchema.parse(blocked.body).code).toBe("IN_USE");
      expect(released.status).toBe(204);
    });

    it("keeps services private to their owner", async () => {
      const { agent, game, level } = await setup();
      const intruder = await signedUp("intruder@mail.com");
      const created = serviceSchema.parse(
        (await agent.post("/api/services").send({ gameId: game.id, serviceCategoryId: level?.id, name: "Night run" }))
          .body,
      );

      expect(
        (await intruder.post("/api/services").send({ gameId: game.id, serviceCategoryId: level?.id, name: "X" }))
          .status,
      ).toBe(404);
      expect((await intruder.get(`/api/services/${created.id}`)).status).toBe(404);
      expect((await intruder.patch(`/api/services/${created.id}`).send({ name: "X" })).status).toBe(404);
      expect((await intruder.delete(`/api/services/${created.id}`)).status).toBe(404);
      expect(z.array(serviceSchema).parse((await intruder.get("/api/services")).body)).toEqual([]);
    });
  });
});
