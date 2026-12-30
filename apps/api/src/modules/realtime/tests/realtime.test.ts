import { randomUUID } from "node:crypto";

import { assetTransactionSchema, customerSchema } from "@naji/schemas";
import type { INestApplication } from "@nestjs/common";
import type { Redis } from "ioredis";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { attach, newAgent, testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postTransaction,
  signUp,
} from "../../../../test/support/ledger-fixture.js";
import { connectMcp, listen } from "../../../../test/support/mcp-client.js";
import { messages, openStream, pause, type SseStream } from "../../../../test/support/sse.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { REDIS } from "../../../shared/redis/redis.js";
import { StorageService } from "../../../shared/storage/storage.service.js";

const SETTLE_MS = 150;

async function cookieOf(app: INestApplication, email: string): Promise<string> {
  const response = await newAgent(app)
    .post("/api/auth/sign-in/email")
    .send({ email, password: "correct-horse-battery" });

  return (response.get("Set-Cookie") ?? []).map((cookie) => cookie.split(";")[0]).join("; ");
}

describe("realtime change stream", () => {
  const ready = testApp((config) => {
    config.realtime.heartbeatMs = 100;
    config.realtime.lifetimeMs = 1500;
  });
  const open: SseStream[] = [];
  let origin = "";
  let fixture: LedgerFixture;

  beforeAll(async () => {
    const { app } = await ready;

    await app.get(StorageService).ensureBucket(process.env.S3_BUCKET_TEST ?? "");
    origin = await listen(app);
  });

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
    fixture = await createLedgerFixture(app);
  });

  afterEach(() => {
    for (const stream of open.splice(0)) {
      stream.close();
    }
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function stream(email = "player@mail.com"): Promise<SseStream> {
    const { app } = await ready;
    const opened = await openStream(`${origin}/api/realtime`, await cookieOf(app, email));

    open.push(opened);

    return opened;
  }

  it("answers 401 without a session", async () => {
    const response = await fetch(`${origin}/api/realtime`);

    expect(response.status).toBe(401);
  });

  it("sends one message per HTTP write on the writer's stream and none on another user's", async () => {
    const { app } = await ready;
    await signUp(app, "other@mail.com");
    const mine = await stream();
    const theirs = await stream("other@mail.com");

    await pause(SETTLE_MS);

    await fixture.agent.post("/api/customers").send({ name: "Ana" });
    await postTransaction(fixture, { quantity: 2, total: "20.00" });
    await pause(SETTLE_MS);

    expect(messages(mine)).toHaveLength(2);
    expect(messages(theirs)).toHaveLength(0);
  });

  it("sends nothing when a deletion impact is read", async () => {
    const ana = customerSchema.parse((await fixture.agent.post("/api/customers").send({ name: "Ana" })).body);
    const mine = await stream();

    await pause(SETTLE_MS);

    const customer = await fixture.agent.get(`/api/customers/deletion-impact?ids=${ana.id}`);
    const game = await fixture.agent.get(`/api/games/${fixture.gameId}/deletion-impact`);

    await pause(SETTLE_MS);

    expect([customer.status, game.status]).toEqual([200, 200]);
    expect(messages(mine)).toHaveLength(0);
  });

  it("sends a message for an attachment upload", async () => {
    const created = assetTransactionSchema.parse((await postTransaction(fixture)).body);
    const file = await sharp({ create: { width: 12, height: 8, channels: 3, background: { r: 1, g: 2, b: 3 } } })
      .jpeg()
      .toBuffer();
    const mine = await stream();

    await pause(SETTLE_MS);

    const response = await attach(fixture.agent, `/api/transactions/${created.id}/media`, file, {
      operationId: randomUUID(),
    });

    await pause(SETTLE_MS);

    expect(response.status).toBe(201);
    expect(messages(mine)).toHaveLength(1);
  });

  it("sends one message for an MCP create_transaction and none for an MCP read", async () => {
    const { app } = await ready;
    const { client } = await connectMcp(app, fixture.agent, { scope: "mcp:read mcp:write" });
    const mine = await stream();

    await pause(SETTLE_MS);
    await client.callTool({ name: "list_inventory", arguments: {} });
    await pause(SETTLE_MS);

    expect(messages(mine)).toHaveLength(0);

    await client.callTool({
      name: "create_transaction",
      arguments: {
        data: {
          gameId: fixture.gameId,
          accountId: fixture.accountId,
          assetId: fixture.swordId,
          serverId: fixture.serverId,
          type: "BUY",
          quantity: 1,
          total: "10.00",
          occurredOn: "2026-11-01T00:00",
        },
      },
    });
    await pause(SETTLE_MS);

    expect(messages(mine)).toHaveLength(1);
  });

  it("sends nothing for a GET or a failed write", async () => {
    const mine = await stream();

    await pause(SETTLE_MS);
    await fixture.agent.get("/api/games");
    await fixture.agent.post("/api/games").send({ name: "RuneScape" });
    await pause(SETTLE_MS);

    expect(messages(mine)).toHaveLength(0);
  });

  it("sends heartbeats as named events and closes the stream at its lifetime", async () => {
    const mine = await stream();

    await pause(400);

    expect(mine.events.some(({ event }) => event === "heartbeat")).toBe(true);
    expect(messages(mine)).toHaveLength(0);

    await mine.closed;

    expect(mine.events.length).toBeGreaterThan(0);
  });

  it("stops delivering to a client that disconnected", async () => {
    const mine = await stream();
    const again = await stream();

    await pause(SETTLE_MS);
    mine.close();
    await pause(SETTLE_MS);
    await fixture.agent.post("/api/customers").send({ name: "Ana" });
    await pause(SETTLE_MS);

    expect(messages(mine)).toHaveLength(0);
    expect(messages(again)).toHaveLength(1);
  });
});

describe("realtime across API instances", () => {
  const ready = Promise.all([testApp(), testApp()]);
  let stream: SseStream;

  beforeEach(async () => {
    const [writer, reader] = await ready;

    await resetDatabase(writer.app.get(PrismaService));
    await signUp(writer.app);

    const origin = await listen(reader.app);

    stream = await openStream(`${origin}/api/realtime`, await cookieOf(reader.app, "player@mail.com"));
  });

  afterEach(() => {
    stream.close();
  });

  afterAll(async () => {
    await Promise.all((await ready).map(({ app }) => app.close()));
  });

  async function writeOnFirstInstance() {
    const [writer] = await ready;
    const agent = newAgent(writer.app);

    await agent
      .post("/api/customers")
      .set("Cookie", await cookieOf(writer.app, "player@mail.com"))
      .send({ name: "Ana" })
      .expect(201);
  }

  it("delivers a write made on one instance to a stream open on another", async () => {
    await writeOnFirstInstance();

    await vi.waitFor(() => expect(messages(stream)).toHaveLength(1));
  });

  it("keeps an open stream working after the Redis subscription drops and returns", async () => {
    const [writer] = await ready;
    const redis = writer.app.get<Redis>(REDIS);
    const subscribed = await redis.pubsub("NUMSUB", "realtime");

    await redis.call("CLIENT", "KILL", "TYPE", "pubsub");
    await vi.waitFor(async () => expect(await redis.pubsub("NUMSUB", "realtime")).toEqual(subscribed));

    await writeOnFirstInstance();

    await vi.waitFor(() => expect(messages(stream)).toHaveLength(1));
  });
});

describe("realtime shutdown", () => {
  it("ends open streams so the API can stop", async () => {
    const { app } = await testApp();

    await resetDatabase(app.get(PrismaService));

    await signUp(app);

    const origin = await listen(app);
    const stream = await openStream(`${origin}/api/realtime`, await cookieOf(app, "player@mail.com"));

    expect(stream.status).toBe(200);

    await app.close();
    await stream.closed;
  }, 15_000);
});
