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

function me(agent: TestAgent, ip: string) {
  return agent.get("/api/me").set("X-Forwarded-For", ip);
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

describe("rate limit across API instances", () => {
  const apps: INestApplication[] = [];

  beforeAll(async () => {
    const config = loadTestConfig();

    config.rateLimit.limit = 2;
    config.rateLimit.authSensitiveMax = 2;

    for (const _ of ["first", "second"]) {
      const app = await createApp(config, createOutbox());

      await app.init();
      apps.push(app);
    }
  });

  afterAll(async () => {
    await Promise.all(apps.map((app) => app.close()));
  });

  async function alternate(request: (agent: TestAgent) => PromiseLike<{ status: number }>): Promise<number[]> {
    const statuses: number[] = [];

    for (const app of [...apps, ...apps]) {
      statuses.push((await request(newAgent(app))).status);
    }

    return statuses;
  }

  it("counts the requests of one IP together on the API routes", async () => {
    const ip = freshIp();

    expect(await alternate((agent) => me(agent, ip))).toEqual([401, 401, 429, 429]);
  });

  it("counts the sign-in attempts of one IP together", async () => {
    const ip = freshIp();
    const statuses = await alternate((agent) =>
      agent
        .post("/api/auth/sign-in/email")
        .set("X-Forwarded-For", ip)
        .send({ email: "nobody@mail.com", password: "wrong-password-here" }),
    );

    expect(statuses).toEqual([401, 401, 429, 429]);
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

describe("MCP rate limit", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const config = loadTestConfig();

    config.rateLimit.nestEnabled = true;
    config.rateLimit.limit = 2;
    config.rateLimit.mcpLimit = 3;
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

  function mcp(ip: string, token: string) {
    return newAgent(app)
      .post("/api/mcp")
      .unset("Origin")
      .set({ "X-Forwarded-For": ip, Authorization: `Bearer ${token}`, Accept: "application/json, text/event-stream" })
      .send({ jsonrpc: "2.0", id: 1, method: "ping" });
  }

  it("answers RATE_LIMITED after its own max, counting random bearer values against the same IP", async () => {
    const ip = freshIp();
    const statuses = [];

    for (let attempt = 0; attempt < 4; attempt++) {
      statuses.push((await mcp(ip, randomUUID())).status);
    }

    expect(statuses).toEqual([401, 401, 401, 429]);
    expect(apiErrorSchema.parse((await mcp(ip, randomUUID())).body).code).toBe("RATE_LIMITED");
  });

  it("does not let the web bucket starve MCP, nor MCP the web", async () => {
    const ip = freshIp();
    const agent = await signUp(app, "buckets@mail.com");
    const web = (): Promise<number> =>
      agent
        .get("/api/me")
        .set("X-Forwarded-For", ip)
        .then(({ status }) => status);

    expect([await web(), await web(), await web()]).toEqual([200, 200, 429]);
    expect((await mcp(ip, randomUUID())).status).toBe(401);

    const other = freshIp();

    for (let attempt = 0; attempt < 4; attempt++) {
      await mcp(other, randomUUID());
    }

    expect((await mcp(other, randomUUID())).status).toBe(429);
    expect(
      await agent
        .get("/api/me")
        .set("X-Forwarded-For", other)
        .then(({ status }) => status),
    ).toBe(200);
  });
});

describe("OAuth endpoints rate limit", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const config = loadTestConfig();

    config.rateLimit.nestEnabled = false;
    config.rateLimit.authEnabled = true;
    config.rateLimit.authSensitiveMax = 2;
    app = await createApp(config, createOutbox());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("limits client registration with the sensitive rule", async () => {
    const ip = freshIp();
    const register = () =>
      newAgent(app)
        .post("/api/auth/oauth2/register")
        .set("X-Forwarded-For", ip)
        .send({ redirect_uris: ["http://localhost:9999/callback"], token_endpoint_auth_method: "none" })
        .then(({ status }) => status);

    const statuses = [await register(), await register(), await register()];

    expect(statuses[2]).toBe(429);
    expect(statuses.slice(0, 2)).not.toContain(429);
  });

  it("limits the token endpoint with the plugin default of 20 per minute", async () => {
    const ip = freshIp();
    const exchange = () =>
      newAgent(app)
        .post("/api/auth/oauth2/token")
        .set("X-Forwarded-For", ip)
        .set("Content-Type", "application/x-www-form-urlencoded")
        .send("grant_type=refresh_token&refresh_token=x&client_id=y")
        .then(({ status }) => status);

    const statuses: number[] = [];

    for (let attempt = 0; attempt < 21; attempt++) {
      statuses.push(await exchange());
    }

    expect(statuses[20]).toBe(429);
    expect(statuses.slice(0, 20)).not.toContain(429);
  });
});
