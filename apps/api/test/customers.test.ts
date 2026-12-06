import { apiErrorSchema, customerSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { PrismaService } from "../src/shared/prisma/prisma.service.js";
import { resetDatabase } from "./support/db.js";
import { newAgent, type TestAgent, testApp } from "./support/http.js";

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
    const ana = await createCustomer(agent, { name: "Ana Souza", phone: "+55 11 99999-0000" });
    await createCustomer(agent, { name: "Bruno" });

    expect(ana.phone).toBe("+55 11 99999-0000");

    const all = z.array(customerSchema).parse((await agent.get("/api/customers")).body);
    const found = z.array(customerSchema).parse((await agent.get("/api/customers?q=SOUZA")).body);

    expect(all.map(({ name }) => name)).toEqual(["Ana Souza", "Bruno"]);
    expect(found.map(({ id }) => id)).toEqual([ana.id]);
  });

  it("updates the name and clears the phone", async () => {
    const agent = await signedUp();
    const ana = await createCustomer(agent, { name: "Ana", phone: "123" });
    const response = await agent.patch(`/api/customers/${ana.id}`).send({ name: "Ana Maria", phone: null });

    expect(response.status).toBe(200);
    expect(customerSchema.parse(response.body)).toEqual({ id: ana.id, name: "Ana Maria", phone: null });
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
