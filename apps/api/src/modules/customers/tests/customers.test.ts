import {
  apiErrorSchema,
  assetTransactionSchema,
  type CommunityIcon,
  customerDeletionImpactSchema,
  customerSchema,
  gameSchema,
  serviceCategorySchema,
  serviceSchema,
  transactionSchema,
} from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { type TestAgent, testApp } from "../../../../test/support/http.js";
import { createLedgerFixture, postService, postTransaction, signUp } from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("customers", () => {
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

  async function createCustomer(agent: TestAgent, body: { name: string; phone?: string }) {
    const response = await agent.post("/api/customers").send(body);

    expect(response.status).toBe(201);

    return customerSchema.parse(response.body);
  }

  it("creates, searches, and lists customers", async () => {
    const agent = await signedUp();
    const ana = await createCustomer(agent, { name: "Ana Souza", phone: "+5511999990000" });
    await createCustomer(agent, { name: "Bruno" });

    expect(ana.phone).toBe("+5511999990000");

    const all = z.array(customerSchema).parse((await agent.get("/api/customers")).body);
    const found = z.array(customerSchema).parse((await agent.get("/api/customers?q=SOUZA")).body);

    expect(all.map(({ name }) => name)).toEqual(["Ana Souza", "Bruno"]);
    expect(found.map(({ id }) => id)).toEqual([ana.id]);
  });

  it("updates the name and clears the phone", async () => {
    const agent = await signedUp();
    const ana = await createCustomer(agent, { name: "Ana", phone: "+5511999990000" });
    const response = await agent.patch(`/api/customers/${ana.id}`).send({ name: "Ana Maria", phone: null });

    expect(response.status).toBe(200);
    expect(customerSchema.parse(response.body)).toEqual({
      id: ana.id,
      name: "Ana Maria",
      phone: null,
      communities: [],
    });
  });

  it("rejects a phone that is not E.164", async () => {
    const agent = await signedUp();
    const response = await agent.post("/api/customers").send({ name: "Ana", phone: "11988880001" });

    expect(response.status).toBe(400);
  });

  it("rejects a duplicate name", async () => {
    const agent = await signedUp();
    await createCustomer(agent, { name: "Ana" });
    const response = await agent.post("/api/customers").send({ name: "Ana" });

    expect(response.status).toBe(409);
    expect(apiErrorSchema.parse(response.body).code).toBe("DUPLICATE_NAME");
  });

  it("deletes a customer", async () => {
    const agent = await signedUp();
    const ana = await createCustomer(agent, { name: "Ana" });

    expect((await agent.delete(`/api/customers/${ana.id}`)).status).toBe(204);
    expect((await agent.get(`/api/customers/${ana.id}`)).status).toBe(404);
  });

  it("deletes the customer and their memberships while keeping transaction amounts and stock", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);
    const ana = await createCustomer(f.agent, { name: "Ana" });
    const guild = (await f.agent.post("/api/communities").send({ name: "Guild" })).body.id;
    expect((await f.agent.patch(`/api/customers/${ana.id}`).send({ communityIds: [guild] })).status).toBe(200);
    await postTransaction(f, { quantity: 2, total: "80.00" });
    const sale = assetTransactionSchema.parse(
      (await postTransaction(f, { type: "SELL", customerId: ana.id, total: "100.00" })).body,
    );
    const prisma = app.get(PrismaService);
    const stocks = await prisma.stock.findMany();

    expect((await f.agent.delete(`/api/customers/${ana.id}`)).status).toBe(204);
    expect((await f.agent.get(`/api/customers/${ana.id}`)).status).toBe(404);
    expect((await f.agent.get("/api/communities")).body).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: guild })]),
    );
    expect(await prisma.customerCommunity.count()).toBe(0);
    expect(await prisma.stock.findMany()).toEqual(stocks);
    expect(assetTransactionSchema.parse((await f.agent.get(`/api/transactions/${sale.id}`)).body)).toEqual({
      ...sale,
      customer: null,
      customerId: null,
    });
  });

  it("deletes a customer's transactions across games and reprices sales that remain", async () => {
    const { app } = await ready;
    const f = await createLedgerFixture(app);
    const ana = await createCustomer(f.agent, { name: "Ana" });
    const bia = await createCustomer(f.agent, { name: "Bia" });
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
    const stranger = await signedUp("stranger@mail.com");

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

  describe("bulk delete", () => {
    it("deletes several customers at once", async () => {
      const agent = await signedUp();
      const ana = await createCustomer(agent, { name: "Ana" });
      const bia = await createCustomer(agent, { name: "Bia" });
      const caio = await createCustomer(agent, { name: "Caio" });

      expect((await agent.post("/api/customers/bulk-delete").send({ ids: [ana.id, bia.id] })).status).toBe(204);

      const left = z.array(customerSchema).parse((await agent.get("/api/customers")).body);

      expect(left.map(({ id }) => id)).toEqual([caio.id]);
    });

    it("keeps transactions without their customer when deleting in bulk", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);
      const ana = await createCustomer(f.agent, { name: "Ana" });
      const bia = await createCustomer(f.agent, { name: "Bia" });

      const trade = transactionSchema.parse((await postTransaction(f, { customerId: ana.id })).body);
      const response = await f.agent.post("/api/customers/bulk-delete").send({ ids: [ana.id, bia.id] });

      expect(response.status).toBe(204);
      expect(z.array(customerSchema).parse((await f.agent.get("/api/customers")).body)).toHaveLength(0);
      expect(transactionSchema.parse((await f.agent.get(`/api/transactions/${trade.id}`)).body).customer).toBeNull();
    });

    it("returns 404 for an unknown or foreign id and deletes nothing", async () => {
      const owner = await signedUp("owner@mail.com");
      const intruder = await signedUp("intruder@mail.com");
      const ana = await createCustomer(owner, { name: "Ana" });
      const mine = await createCustomer(intruder, { name: "Mine" });

      expect((await intruder.post("/api/customers/bulk-delete").send({ ids: [mine.id, ana.id] })).status).toBe(404);
      expect(z.array(customerSchema).parse((await intruder.get("/api/customers")).body)).toHaveLength(1);
      expect(z.array(customerSchema).parse((await owner.get("/api/customers")).body)).toHaveLength(1);
    });

    it("validates the ids", async () => {
      const agent = await signedUp();

      for (const ids of [[], ["a", "a"], Array.from({ length: 101 }, (_, index) => `id${index}`)]) {
        expect((await agent.post("/api/customers/bulk-delete").send({ ids })).status).toBe(400);
      }
    });
  });

  describe("communities", () => {
    async function createCommunity(agent: TestAgent, name: string, icon?: CommunityIcon) {
      const response = await agent.post("/api/communities").send({ name, icon });

      return response.body.id as string;
    }

    it("links a customer to communities on create, ordered by name", async () => {
      const agent = await signedUp();
      const guild = await createCommunity(agent, "Guild", "discord");
      const alpha = await createCommunity(agent, "Alpha");
      const response = await agent.post("/api/customers").send({ name: "Ana", communityIds: [guild, alpha] });

      expect(response.status).toBe(201);
      expect(customerSchema.parse(response.body).communities).toEqual([
        { id: alpha, name: "Alpha", icon: "users-round" },
        { id: guild, name: "Guild", icon: "discord" },
      ]);
    });

    it("replaces the set on update, keeps it when omitted, and clears it with an empty list", async () => {
      const agent = await signedUp();
      const guild = await createCommunity(agent, "Guild");
      const alpha = await createCommunity(agent, "Alpha");
      const ana = await createCustomer(agent, { name: "Ana" });

      await agent.patch(`/api/customers/${ana.id}`).send({ communityIds: [guild, alpha] });

      const replaced = await agent.patch(`/api/customers/${ana.id}`).send({ communityIds: [alpha] });

      expect(customerSchema.parse(replaced.body).communities.map(({ id }) => id)).toEqual([alpha]);

      const renamed = await agent.patch(`/api/customers/${ana.id}`).send({ name: "Ana Maria" });

      expect(customerSchema.parse(renamed.body).communities.map(({ id }) => id)).toEqual([alpha]);

      const cleared = await agent.patch(`/api/customers/${ana.id}`).send({ communityIds: [] });

      expect(customerSchema.parse(cleared.body).communities).toEqual([]);
    });

    it("lists the communities on the list and the detail", async () => {
      const agent = await signedUp();
      const guild = await createCommunity(agent, "Guild", "discord");
      const ana = (await agent.post("/api/customers").send({ name: "Ana", communityIds: [guild] })).body.id;
      const list = await agent.get("/api/customers");
      const detail = await agent.get(`/api/customers/${ana}`);

      expect(list.body[0].communities).toEqual([{ id: guild, name: "Guild", icon: "discord" }]);
      expect(detail.body.communities).toEqual([{ id: guild, name: "Guild", icon: "discord" }]);
    });

    it("refuses an unknown or foreign community and writes nothing", async () => {
      const agent = await signedUp();
      const other = await signedUp("other@mail.com");
      const foreign = await createCommunity(other, "Theirs");
      const mine = await createCommunity(agent, "Mine");
      const ana = await createCustomer(agent, { name: "Ana" });

      await agent.patch(`/api/customers/${ana.id}`).send({ communityIds: [mine] });

      const created = await agent.post("/api/customers").send({ name: "Bruno", communityIds: [mine, foreign] });
      const updated = await agent.patch(`/api/customers/${ana.id}`).send({ name: "Changed", communityIds: [foreign] });
      const unknown = await agent.patch(`/api/customers/${ana.id}`).send({ communityIds: ["nope"] });

      expect(created.status).toBe(422);
      expect(apiErrorSchema.parse(created.body).code).toBe("INVALID_REFERENCE");
      expect(updated.status).toBe(422);
      expect(unknown.status).toBe(422);

      const customers = z.array(customerSchema).parse((await agent.get("/api/customers")).body);

      expect(customers.map(({ name }) => name)).toEqual(["Ana"]);
      expect(customers[0]?.communities.map(({ id }) => id)).toEqual([mine]);
    });

    it("rejects duplicate ids and more than 50 ids", async () => {
      const agent = await signedUp();
      const guild = await createCommunity(agent, "Guild");

      expect((await agent.post("/api/customers").send({ name: "Ana", communityIds: [guild, guild] })).status).toBe(400);
      expect(
        (
          await agent
            .post("/api/customers")
            .send({ name: "Ana", communityIds: Array.from({ length: 51 }, (_, index) => `id-${index}`) })
        ).status,
      ).toBe(400);
    });

    it("removes the memberships when the customer is deleted", async () => {
      const { app } = await ready;
      const agent = await signedUp();
      const guild = await createCommunity(agent, "Guild");
      const ana = (await agent.post("/api/customers").send({ name: "Ana", communityIds: [guild] })).body.id;

      await agent.delete(`/api/customers/${ana}`);

      expect(await app.get(PrismaService).customerCommunity.count()).toBe(0);
      expect((await agent.get("/api/communities")).body[0].members).toEqual([]);
    });

    it("does not accept communityIds on a customer created inside a transaction", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);
      const guild = await createCommunity(f.agent, "Guild");
      const response = await postTransaction(f, { newCustomer: { name: "Ana", communityIds: [guild] } });

      expect(response.status).toBe(400);
    });
  });

  it("hides another user's customer", async () => {
    const owner = await signedUp("owner@mail.com");
    const intruder = await signedUp("intruder@mail.com");
    const ana = await createCustomer(owner, { name: "Ana" });

    expect((await intruder.get(`/api/customers/${ana.id}`)).status).toBe(404);
    expect((await intruder.patch(`/api/customers/${ana.id}`).send({ name: "X" })).status).toBe(404);
    expect((await intruder.delete(`/api/customers/${ana.id}`)).status).toBe(404);
    expect(z.array(customerSchema).parse((await intruder.get("/api/customers")).body)).toEqual([]);
  });
});
