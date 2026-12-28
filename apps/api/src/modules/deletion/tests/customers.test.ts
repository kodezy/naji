import {
  assetTransactionSchema,
  customerDeletionImpactSchema,
  customerSchema,
  gameSchema,
  serviceCategorySchema,
  serviceSchema,
  transactionSchema,
} from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { type TestAgent, testApp } from "../../../../test/support/http.js";
import { createLedgerFixture, postService, postTransaction, signUp } from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("customer deletion with transactions", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function createCustomer(agent: TestAgent, name: string) {
    return customerSchema.parse((await agent.post("/api/customers").send({ name })).body);
  }

  it("deletes a customer's transactions across games and reprices sales that remain", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);
    const ana = await createCustomer(f.agent, "Ana");
    const bia = await createCustomer(f.agent, "Bia");
    const buy = transactionSchema.parse((await postTransaction(f, { customerId: ana.id, total: "100.00" })).body);
    await postTransaction(f, { quantity: 2, total: "80.00" });
    const sale = assetTransactionSchema.parse(
      (await postTransaction(f, { type: "SELL", customerId: bia.id, total: "100.00" })).body,
    );
    const secondGame = gameSchema.parse((await f.agent.post("/api/games").send({ name: "Ragnarok" })).body);
    const [serviceCategory] = serviceCategorySchema
      .array()
      .parse((await f.agent.get(`/api/service-categories?gameId=${secondGame.id}`)).body);
    const service = serviceSchema.parse(
      (
        await f.agent.post("/api/services").send({
          gameId: secondGame.id,
          serviceCategoryId: serviceCategory?.id,
          name: "Level up",
        })
      ).body,
    );
    const booking = transactionSchema.parse(
      (await postService(f, { gameId: secondGame.id, serviceId: service.id, customerId: ana.id })).body,
    );
    const impact = customerDeletionImpactSchema.parse(
      (await f.agent.get(`/api/customers/deletion-impact?ids=${ana.id}`)).body,
    );
    const url = `/api/customers/${ana.id}/delete-with-transactions`;
    const stranger = await signUp(app, "stranger@mail.com");

    expect(impact).toEqual({ transactions: 2, games: 2 });
    expect((await stranger.get(`/api/customers/deletion-impact?ids=${ana.id}`)).status).toBe(404);
    expect((await stranger.post(url).send({ ...impact, name: ana.name })).status).toBe(404);
    expect((await f.agent.post(url).send({ ...impact, name: "Different name" })).status).toBe(409);
    expect((await f.agent.post(url).send({ ...impact, transactions: 1, name: ana.name })).status).toBe(409);
    expect((await f.agent.get(`/api/transactions/${buy.id}`)).status).toBe(200);
    expect((await f.agent.get(`/api/customers/${ana.id}`)).status).toBe(200);

    expect((await f.agent.post(url).send({ ...impact, name: ana.name })).status).toBe(204);
    expect((await f.agent.get(`/api/customers/${ana.id}`)).status).toBe(404);
    expect((await f.agent.get(`/api/transactions/${buy.id}`)).status).toBe(404);
    expect((await f.agent.get(`/api/transactions/${booking.id}`)).status).toBe(404);
    expect(assetTransactionSchema.parse((await f.agent.get(`/api/transactions/${sale.id}`)).body)).toMatchObject({
      customer: { id: bia.id },
      costOfSale: "40.00",
      profit: "60.00",
    });
    const stock = await app.get(PrismaService).stock.findFirstOrThrow({ where: { assetId: f.swordId } });

    expect(stock.quantity).toBe(1n);
    expect(stock.cost.toFixed(2)).toBe("40.00");
  });
});
