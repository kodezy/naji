import { randomUUID } from "node:crypto";

import { apiErrorSchema } from "@naji/schemas";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../test/support/db.js";
import { loadTestConfig, newAgent, type TestAgent, testApp } from "../../../test/support/http.js";
import { signUp } from "../../../test/support/ledger-fixture.js";
import { createOutbox } from "../../../test/support/outbox.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { createApp } from "../create-app.js";

let nextOctet = 1;

function freshIp(): string {
  const octet = nextOctet++;

  return `203.0.113.${octet}`;
}

describe("Nest rate limit", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const config = loadTestConfig();

    config.rateLimit.nestEnabled = true;
    config.rateLimit.limit = 2;
    config.rateLimit.authEnabled = false;
    app = await createApp(config, createOutbox());
    await app.init();
  });

  beforeEach(async () => {
    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    await app.close();
  });

  function me(agent: TestAgent, ip: string) {
    return agent.get("/api/me").set("X-Forwarded-For", ip);
  }

  it("returns RATE_LIMITED on the third authenticated GET from the same IP", async () => {
    const ip = freshIp();
    const agent = await signUp(app);
    const first = await me(agent, ip);
    const second = await me(agent, ip);
    const third = await me(agent, ip);

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(third.status).toBe(429);
    expect(apiErrorSchema.parse(third.body)).toEqual({ code: "RATE_LIMITED", message: "Too many requests" });
  });

  it("returns 429 instead of another 401 on the third anonymous GET from the same IP", async () => {
    const ip = freshIp();
    const agent = newAgent(app);
    const first = await me(agent, ip);
    const second = await me(agent, ip);
    const third = await me(agent, ip);

    expect([first.status, second.status]).toEqual([401, 401]);
    expect(third.status).toBe(429);
    expect(apiErrorSchema.parse(third.body).code).toBe("RATE_LIMITED");
  });

  it("tracks each forwarded IP separately", async () => {
    const firstIp = freshIp();
    const secondIp = freshIp();
    const agent = await signUp(app, "second-ip@mail.com");

    expect((await me(agent, firstIp)).status).toBe(200);
    expect((await me(agent, firstIp)).status).toBe(200);
    expect((await me(agent, firstIp)).status).toBe(429);
    expect((await me(agent, secondIp)).status).toBe(200);
  });

  it("rejects a write after the IP is exhausted without inserting a transaction", async () => {
    const ip = freshIp();
    const agent = await signUp(app, "writer@mail.com");
    const prisma = app.get(PrismaService);

    expect((await me(agent, ip)).status).toBe(200);
    expect((await me(agent, ip)).status).toBe(200);

    const before = await prisma.transaction.count();
    const response = await agent
      .post("/api/transactions")
      .set("X-Forwarded-For", ip)
      .set("Idempotency-Key", randomUUID())
      .send({
        gameId: randomUUID(),
        accountId: randomUUID(),
        assetId: randomUUID(),
        type: "BUY",
        quantity: 1,
        total: "10.00",
        occurredOn: "2026-11-01",
      });

    expect(response.status).toBe(429);
    expect(apiErrorSchema.parse(response.body).code).toBe("RATE_LIMITED");
    expect(await prisma.transaction.count()).toBe(before);
    expect(await prisma.idempotencyKey.count()).toBe(0);
  });
});

describe("shared testApp is not rate limited", () => {
  const ready = testApp();

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  it("still signs up and reads me", async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
    const agent = await signUp(app, "unlimited@mail.com");
    const first = await agent.get("/api/me");
    const second = await agent.get("/api/me");
    const third = await agent.get("/api/me");

    expect([first.status, second.status, third.status]).toEqual([200, 200, 200]);
  });
});
