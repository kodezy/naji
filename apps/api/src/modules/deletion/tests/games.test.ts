import { assetSchema, categorySchema, gameDeletionImpactSchema, gameSchema, transactionSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  postService,
  postTransaction,
  signUp,
  transactionBody,
} from "../../../../test/support/ledger-fixture.js";
import { queueBehindStocks } from "../../../../test/support/locks.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("game deletion with records", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  it("deletes a game with its transactions and records and leaves other games alone", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);
    const purchase = transactionSchema.parse((await postTransaction(f, { total: "100.00" })).body);
    const booking = transactionSchema.parse((await postService(f)).body);
    const customer = (await f.agent.post("/api/customers").send({ name: "Ana" })).body;
    const other = gameSchema.parse((await f.agent.post("/api/games").send({ name: "Ragnarok" })).body);
    const [category] = z.array(categorySchema).parse((await f.agent.get(`/api/categories?gameId=${other.id}`)).body);
    const otherAsset = assetSchema.parse(
      (await f.agent.post("/api/assets").send({ gameId: other.id, categoryId: category?.id, name: "Card" })).body,
    );
    const kept = transactionSchema.parse(
      (
        await postTransaction(f, {
          gameId: other.id,
          assetId: otherAsset.id,
          accountId: undefined,
          serverId: undefined,
          customerId: customer.id,
        })
      ).body,
    );
    const url = `/api/games/${f.gameId}`;
    const impact = gameDeletionImpactSchema.parse((await f.agent.get(`${url}/deletion-impact`)).body);
    const stranger = await signUp(app, "stranger@mail.com");

    expect(impact).toEqual({ accounts: 2, servers: 1, assets: 2, services: 2, transactions: 2 });
    expect((await stranger.get(`${url}/deletion-impact`)).status).toBe(404);
    expect((await stranger.post(`${url}/delete-with-records`).send({ ...impact, name: "RuneScape" })).status).toBe(404);
    expect((await f.agent.delete(url)).status).toBe(409);
    expect((await f.agent.post(`${url}/delete-with-records`).send({ ...impact, name: "Other" })).status).toBe(409);
    expect(
      (await f.agent.post(`${url}/delete-with-records`).send({ ...impact, assets: 1, name: "RuneScape" })).status,
    ).toBe(409);
    expect((await f.agent.get(`/api/transactions/${purchase.id}`)).status).toBe(200);

    expect((await f.agent.post(`${url}/delete-with-records`).send({ ...impact, name: "RuneScape" })).status).toBe(204);
    expect((await f.agent.get(url)).status).toBe(404);
    expect((await f.agent.get(`/api/transactions/${purchase.id}`)).status).toBe(404);
    expect((await f.agent.get(`/api/transactions/${booking.id}`)).status).toBe(404);
    expect((await f.agent.get(`/api/transactions/${kept.id}`)).status).toBe(200);
    expect((await f.agent.get(`/api/customers/${customer.id}`)).status).toBe(200);
    expect((await f.agent.get(`/api/games/${other.id}`)).status).toBe(200);

    const prisma = app.get(PrismaService);

    expect(await prisma.stock.count({ where: { gameId: f.gameId } })).toBe(0);
    expect(await prisma.stock.count({ where: { gameId: other.id } })).toBe(1);
  });

  it("deletes the game when a trade is moved to another account at the same time", async () => {
    const { app } = await ready;
    const prisma = app.get(PrismaService);
    const f = await createLedgerFixture(app);
    const trade = transactionSchema.parse((await postTransaction(f)).body);
    const url = `/api/games/${f.gameId}`;
    const impact = gameDeletionImpactSchema.parse((await f.agent.get(`${url}/deletion-impact`)).body);

    const [deletion, edit] = await queueBehindStocks(prisma, [
      () => f.agent.post(`${url}/delete-with-records`).send({ ...impact, name: "RuneScape" }),
      () => f.agent.patch(`/api/transactions/${trade.id}`).send(transactionBody(f, { accountId: f.otherAccountId })),
    ]);

    expect(deletion?.status).toBe(204);
    expect(edit?.status).toBe(404);
    expect(await prisma.stock.count()).toBe(0);
  });

  it("deletes a game that has no records", async () => {
    const { app } = await ready;
    const agent = await signUp(app);
    const game = gameSchema.parse((await agent.post("/api/games").send({ name: "RuneScape" })).body);
    const impact = gameDeletionImpactSchema.parse((await agent.get(`/api/games/${game.id}/deletion-impact`)).body);

    expect(impact).toEqual({ accounts: 0, servers: 0, assets: 0, services: 0, transactions: 0 });
    expect(
      (await agent.post(`/api/games/${game.id}/delete-with-records`).send({ ...impact, name: "RuneScape" })).status,
    ).toBe(204);
  });
});
