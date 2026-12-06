import { accountSchema, apiErrorSchema, assetSchema, categorySchema, gameSchema, worldSchema } from "@naji/schemas";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { PrismaService } from "../src/shared/prisma/prisma.service.js";
import { resetDatabase } from "./support/db.js";
import { newAgent, type TestAgent, testApp } from "./support/http.js";

const PASSWORD = "correct-horse-battery";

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
    const agent = newAgent(app as INestApplication);
    const response = await agent.post("/api/auth/sign-up/email").send({ email, password: PASSWORD, name: "Test User" });

    expect(response.status).toBe(200);

    return agent;
  }

  async function createGame(agent: TestAgent, name = "Tibia") {
    const response = await agent.post("/api/games").send({ name });

    expect(response.status).toBe(201);

    return gameSchema.parse(response.body);
  }

  async function createCategoryId(agent: TestAgent): Promise<string> {
    const response = await agent.get("/api/categories");
    const [first] = z.array(categorySchema).parse(response.body);

    if (!first) {
      throw new Error("No categories found");
    }

    return first.id;
  }

  it("gives a new user the default categories", async () => {
    const agent = await signedUp();
    const response = await agent.get("/api/categories");

    expect(response.status).toBe(200);
    expect(
      z
        .array(categorySchema)
        .parse(response.body)
        .map(({ name }) => name)
        .sort(),
    ).toEqual(["Character", "Currency", "Item"]);
  });

  it("creates and lists games, accounts, worlds, and assets", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const other = await createGame(agent, "Ragnarok");
    const categoryId = await createCategoryId(agent);

    const account = await agent.post("/api/accounts").send({ gameId: game.id, name: "Main" });
    const otherAccount = await agent.post("/api/accounts").send({ gameId: other.id, name: "Main" });
    const world = await agent.post("/api/worlds").send({ gameId: game.id, name: "Antica" });
    const asset = await agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Magic Sword" });
    await agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Plate Armor" });

    expect(account.status).toBe(201);
    expect(otherAccount.status).toBe(201);
    expect(world.status).toBe(201);
    expect(asset.status).toBe(201);
    expect(assetSchema.parse(asset.body)).toMatchObject({ name: "Magic Sword", isCurrency: false });

    const games = await agent.get("/api/games");
    const accounts = await agent.get(`/api/accounts?gameId=${game.id}`);
    const worlds = await agent.get(`/api/worlds?gameId=${game.id}`);
    const assets = await agent.get(`/api/assets?gameId=${game.id}&q=SWORD`);

    expect(z.array(gameSchema).parse(games.body)).toHaveLength(2);
    expect(z.array(accountSchema).parse(accounts.body)).toHaveLength(1);
    expect(z.array(worldSchema).parse(worlds.body)).toHaveLength(1);
    expect(
      z
        .array(assetSchema)
        .parse(assets.body)
        .map(({ name }) => name),
    ).toEqual(["Magic Sword"]);
  });

  it("renames records", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const response = await agent.patch(`/api/games/${game.id}`).send({ name: "Tibia Classic" });

    expect(response.status).toBe(200);
    expect(gameSchema.parse(response.body).name).toBe("Tibia Classic");
  });

  it("rejects a duplicate game name", async () => {
    const agent = await signedUp();
    await createGame(agent);
    const response = await agent.post("/api/games").send({ name: "Tibia" });

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("DUPLICATE_NAME");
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

  it("rejects deleting a category that has assets", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const categoryId = await createCategoryId(agent);
    await agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Magic Sword" });
    const response = await agent.delete(`/api/categories/${categoryId}`);

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("IN_USE");
  });

  it("sets the game currency and flags the asset", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const categoryId = await createCategoryId(agent);
    const asset = assetSchema.parse(
      (await agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Gold" })).body,
    );
    const response = await agent.put(`/api/games/${game.id}/currency`).send({ assetId: asset.id });

    expect(response.status).toBe(200);
    expect(gameSchema.parse(response.body).currencyAssetId).toBe(asset.id);
    expect(assetSchema.parse((await agent.get(`/api/assets/${asset.id}`)).body).isCurrency).toBe(true);
    expect((await agent.delete(`/api/assets/${asset.id}`)).status).toBe(409);
  });

  it("rejects a currency asset from another game", async () => {
    const agent = await signedUp();
    const game = await createGame(agent);
    const other = await createGame(agent, "Ragnarok");
    const categoryId = await createCategoryId(agent);
    const asset = assetSchema.parse(
      (await agent.post("/api/assets").send({ gameId: other.id, categoryId, name: "Zeny" })).body,
    );
    const response = await agent.put(`/api/games/${game.id}/currency`).send({ assetId: asset.id });

    expect(response.status).toBe(422);
    expect(apiErrorSchema.parse(response.body).code).toBe("INVALID_REFERENCE");
  });

  it("rejects an account for a game that is not the user's", async () => {
    const owner = await signedUp("owner@mail.com");
    const intruder = await signedUp("intruder@mail.com");
    const game = await createGame(owner);
    const response = await intruder.post("/api/accounts").send({ gameId: game.id, name: "Main" });

    expect(response.status).toBe(422);
    expect(apiErrorSchema.parse(response.body).code).toBe("INVALID_REFERENCE");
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
    const categoryId = await createCategoryId(agent);
    const asset = assetSchema.parse(
      (await agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Magic Sword" })).body,
    );
    const response = await agent.patch(`/api/assets/${asset.id}`).send({ gameId: game.id, name: "Sword" });

    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(response.body).code).toBe("VALIDATION_ERROR");
  });
});
