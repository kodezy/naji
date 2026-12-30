import { randomUUID } from "node:crypto";

import { assetSchema, categorySchema, gameSchema, serviceCategorySchema, serviceSchema } from "@naji/schemas";
import type { INestApplication } from "@nestjs/common";
import { z } from "zod";

import { PrismaService } from "../../src/shared/prisma/prisma.service.js";
import { newAgent, type TestAgent } from "./http.js";

export type LedgerFixture = {
  agent: TestAgent;
  gameId: string;
  accountId: string;
  otherAccountId: string;
  serverId: string;
  swordId: string;
  goldId: string;
  categoryId: string;
  levelId: string;
  questId: string;
  nightRunId: string;
  barrowsGlovesId: string;
};

export async function signUp(app: INestApplication, email = "player@mail.com"): Promise<TestAgent> {
  const agent = newAgent(app);
  const credentials = { email, password: "correct-horse-battery" };
  const response = await agent.post("/api/auth/sign-up/email").send({ ...credentials, name: "Test User" });

  if (response.status !== 200) {
    throw new Error(`Sign-up failed with ${response.status}`);
  }

  await app.get(PrismaService).user.update({ where: { email: email.toLowerCase() }, data: { emailVerified: true } });

  const signIn = await agent.post("/api/auth/sign-in/email").send(credentials);

  if (signIn.status !== 200) {
    throw new Error(`Sign-in failed with ${signIn.status}`);
  }

  return agent;
}

export async function createLedgerFixture(app: INestApplication, email?: string): Promise<LedgerFixture> {
  const agent = await signUp(app, email);
  const game = gameSchema.parse((await agent.post("/api/games").send({ name: "RuneScape" })).body);
  const categories = z.array(categorySchema).parse((await agent.get(`/api/categories?gameId=${game.id}`)).body);
  const categoryId = categories.find(({ name }) => name === "Item")?.id ?? "";
  const currencyCategoryId = categories.find(({ name }) => name === "Currency")?.id ?? categoryId;
  const serviceCategories = z
    .array(serviceCategorySchema)
    .parse((await agent.get(`/api/service-categories?gameId=${game.id}`)).body);
  const levelId = serviceCategories.find(({ name }) => name === "Level")?.id ?? "";
  const questId = serviceCategories.find(({ name }) => name === "Quest")?.id ?? "";
  const nightRun = serviceSchema.parse(
    (await agent.post("/api/services").send({ gameId: game.id, serviceCategoryId: levelId, name: "Night run" })).body,
  );
  const barrowsGloves = serviceSchema.parse(
    (await agent.post("/api/services").send({ gameId: game.id, serviceCategoryId: questId, name: "Barrows Gloves" }))
      .body,
  );
  const account = (await agent.post("/api/accounts").send({ gameId: game.id, name: "Main" })).body;
  const other = (await agent.post("/api/accounts").send({ gameId: game.id, name: "Alt" })).body;
  const server = (await agent.post("/api/servers").send({ gameId: game.id, name: "World 301" })).body;
  const sword = assetSchema.parse(
    (await agent.post("/api/assets").send({ gameId: game.id, categoryId, name: "Sword" })).body,
  );
  const gold = assetSchema.parse(
    (await agent.post("/api/assets").send({ gameId: game.id, categoryId: currencyCategoryId, name: "Gold" })).body,
  );

  return {
    agent,
    gameId: game.id,
    accountId: account.id,
    otherAccountId: other.id,
    serverId: server.id,
    swordId: sword.id,
    goldId: gold.id,
    categoryId,
    levelId,
    questId,
    nightRunId: nightRun.id,
    barrowsGlovesId: barrowsGloves.id,
  };
}

export function transactionBody(f: LedgerFixture, overrides: Record<string, unknown> = {}) {
  return {
    gameId: f.gameId,
    accountId: f.accountId,
    assetId: f.swordId,
    serverId: f.serverId,
    type: "BUY",
    quantity: 1,
    total: "100.00",
    occurredOn: "2026-11-01T00:00",
    ...overrides,
  };
}

export function postTransaction(f: LedgerFixture, overrides: Record<string, unknown> = {}) {
  return f.agent.post("/api/transactions").set("Idempotency-Key", randomUUID()).send(transactionBody(f, overrides));
}

export function serviceBody(f: LedgerFixture, overrides: Record<string, unknown> = {}) {
  return {
    recordKind: "SERVICE",
    gameId: f.gameId,
    serviceId: f.nightRunId,
    status: "IN_PROGRESS",
    pricing: "FIXED",
    price: "120.00",
    startedAt: "2026-11-30T09:00",
    ...overrides,
  };
}

export function postService(f: LedgerFixture, overrides: Record<string, unknown> = {}) {
  return f.agent.post("/api/transactions").set("Idempotency-Key", randomUUID()).send(serviceBody(f, overrides));
}
