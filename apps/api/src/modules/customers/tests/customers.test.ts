import { apiErrorSchema, customerSchema, customersInUseDetailsSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { newAgent, type TestAgent, testApp } from "../../../../test/support/http.js";
import { createLedgerFixture, postTransaction } from "../../../../test/support/ledger-fixture.js";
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
    const agent = newAgent(app);
    const response = await agent
      .post("/api/auth/sign-up/email")
      .send({ email, password: "correct-horse-battery", name: "Test User" });

    expect(response.status).toBe(200);

    return agent;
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
    expect(customerSchema.parse(response.body)).toEqual({ id: ana.id, name: "Ana Maria", phone: null });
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

    it("refuses all of them when some have transactions and names those", async () => {
      const { app } = await ready;
      const f = await createLedgerFixture(app);
      const ana = await createCustomer(f.agent, { name: "Ana" });
      const bia = await createCustomer(f.agent, { name: "Bia" });

      await postTransaction(f, { customerId: ana.id, quantity: 1, total: "100.00" });

      const response = await f.agent.post("/api/customers/bulk-delete").send({ ids: [ana.id, bia.id] });
      const error = apiErrorSchema.parse(response.body);

      expect(response.status).toBe(409);
      expect(error.code).toBe("IN_USE");
      expect(customersInUseDetailsSchema.parse(error.details)).toEqual({ customerIds: [ana.id] });
      expect(z.array(customerSchema).parse((await f.agent.get("/api/customers")).body)).toHaveLength(2);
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
