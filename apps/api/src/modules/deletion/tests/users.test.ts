import { apiErrorSchema } from "@naji/schemas";
import { type INestApplication, Logger } from "@nestjs/common";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { attach, newAgent, type TestAgent, testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postService,
  postTransaction,
  signUp,
} from "../../../../test/support/ledger-fixture.js";
import { queueBehindUsers } from "../../../../test/support/locks.js";
import { connectMcp, REDIRECT_URI } from "../../../../test/support/mcp-client.js";
import { linkPath } from "../../../../test/support/outbox.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { StorageService } from "../../../shared/storage/storage.service.js";
import { GamesRepository } from "../../catalog/games/games.repository.js";

const EMAIL = "player@mail.com";
const OTHER_EMAIL = "other@mail.com";
const PASSWORD = "correct-horse-battery";
const BUCKET = process.env.S3_BUCKET_TEST ?? "";
const ERASE_TIMEOUT_MS = 15_000;
const FILE = Buffer.from("receipt", "utf8");

type Recorded = LedgerFixture & { userId: string; storageKey: string };

describe("user deletion", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app, outbox } = await ready;

    await resetDatabase(app.get(PrismaService));
    await outbox.clear(app);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function record(app: INestApplication, email: string): Promise<Recorded> {
    const prisma = app.get(PrismaService);
    const f = await createLedgerFixture(app, email);
    const community = (await f.agent.post("/api/communities").send({ name: "Traders" })).body;
    const customer = (await f.agent.post("/api/customers").send({ name: "Ana", communityIds: [community.id] })).body;
    const trade = (await postTransaction(f, { customerId: customer.id })).body;

    expect((await postService(f)).status).toBe(201);
    expect(
      (
        await attach(f.agent, `/api/transactions/${trade.id}/media`, FILE, {
          filename: "receipt.txt",
          contentType: "text/plain",
        })
      ).status,
    ).toBe(201);

    const { id: userId } = await prisma.user.findUniqueOrThrow({ where: { email } });
    const { storageKey } = await prisma.transactionMedia.findFirstOrThrow({ where: { userId } });

    return { ...f, userId, storageKey };
  }

  async function requestToken(agent: TestAgent): Promise<string> {
    const { app, outbox } = await ready;

    expect((await agent.post("/api/me/deletion-request").send({})).status).toBe(204);

    const link = linkPath((await outbox.delivered(app)).at(-1));

    return new URL(link, "http://localhost").searchParams.get("token") ?? "";
  }

  function confirm(agent: TestAgent, token: string) {
    return agent.post("/api/me/delete").send({ token });
  }

  async function rowsOf(prisma: PrismaService, userId: string): Promise<Record<string, number>> {
    const tables = await prisma.$queryRaw<{ name: string }[]>`
      SELECT table_name AS name FROM information_schema.columns
      WHERE table_schema = 'public' AND column_name = 'userId'
      ORDER BY table_name
    `;
    const rows: Record<string, number> = {
      user: await prisma.user.count({ where: { id: userId } }),
      verification: await prisma.verification.count({
        where: { OR: [{ value: { contains: userId } }, { identifier: { contains: userId } }] },
      }),
    };

    for (const { name } of tables) {
      const [row] = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
        `SELECT count(*) AS count FROM "${name}" WHERE "userId" = $1`,
        userId,
      );

      rows[name] = Number(row?.count);
    }

    return rows;
  }

  function emptyTables(rows: Record<string, number>): string[] {
    return Object.keys(rows).filter((name) => rows[name] === 0);
  }

  it("erases everything of the user and nothing of another one", { timeout: ERASE_TIMEOUT_MS }, async () => {
    const { app, outbox } = await ready;
    const prisma = app.get(PrismaService);
    const storage = app.get(StorageService);
    const player = await record(app, EMAIL);
    const other = await record(app, OTHER_EMAIL);
    const secondSession = newAgent(app);

    await secondSession.post("/api/auth/sign-in/email").send({ email: EMAIL, password: PASSWORD });

    const { client, provider } = await connectMcp(app, player.agent);

    await player.agent.get(
      `/api/auth/oauth2/authorize?${new URLSearchParams({
        client_id: provider.information?.client_id ?? "",
        redirect_uri: REDIRECT_URI,
        response_type: "code",
        scope: "mcp:read",
        state: "unused",
        code_challenge: "a".repeat(43),
        code_challenge_method: "S256",
      })}`,
    );
    await newAgent(app).post("/api/auth/request-password-reset").send({ email: EMAIL });
    await outbox.clear(app);

    const token = await requestToken(player.agent);
    const before = await rowsOf(prisma, player.userId);
    const otherBefore = await rowsOf(prisma, other.userId);

    expect(emptyTables(before)).toEqual(["oauthAccessToken", "oauthClient"]);
    expect(before.verification).toBeGreaterThanOrEqual(2);

    expect((await confirm(player.agent, token)).status).toBe(204);

    const after = await rowsOf(prisma, player.userId);

    expect(emptyTables(after)).toEqual(Object.keys(after));
    expect(await rowsOf(prisma, other.userId)).toEqual(otherBefore);
    await expect(storage.get(BUCKET, player.storageKey)).rejects.toMatchObject({ name: "NoSuchKey" });
    expect(Buffer.from(await storage.get(BUCKET, other.storageKey))).toEqual(FILE);

    expect((await player.agent.get("/api/me")).status).toBe(401);
    expect((await secondSession.get("/api/me")).status).toBe(401);
    await expect(client.callTool({ name: "get_me", arguments: {} })).rejects.toThrow();

    const returning = await signUp(app, EMAIL);

    expect((await returning.get("/api/games")).body).toEqual([]);
  });

  it("refuses an unknown, replaced, expired, or foreign link and deletes nothing", async () => {
    const { app } = await ready;
    const prisma = app.get(PrismaService);
    const f = await createLedgerFixture(app, EMAIL);
    const other = await signUp(app, OTHER_EMAIL);
    const foreign = await requestToken(other);
    const replaced = await requestToken(f.agent);
    const current = await requestToken(f.agent);

    async function expectRefused(token: string) {
      const response = await confirm(f.agent, token);

      expect(response.status).toBe(422);
      expect(apiErrorSchema.parse(response.body).code).toBe("INVALID_DELETION_LINK");
    }

    await expectRefused("unknown");
    await expectRefused(foreign);
    await expectRefused(replaced);
    await prisma.verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await expectRefused(current);

    expect(await prisma.user.count()).toBe(2);
    expect((await f.agent.get(`/api/games/${f.gameId}`)).status).toBe(200);
  });

  it("requires a session and a token", async () => {
    const { app } = await ready;
    const agent = await signUp(app, EMAIL);

    expect((await confirm(newAgent(app), await requestToken(agent))).status).toBe(401);
    expect((await agent.post("/api/me/delete").send({})).status).toBe(400);
    expect(await app.get(PrismaService).user.count()).toBe(1);
  });

  it("does not let a used link erase the account created again with the same email", async () => {
    const { app } = await ready;
    const agent = await signUp(app, EMAIL);
    const token = await requestToken(agent);

    expect((await confirm(agent, token)).status).toBe(204);

    const returning = await signUp(app, EMAIL);

    expect((await confirm(returning, token)).status).toBe(422);
    expect((await returning.get("/api/me")).status).toBe(200);
  });

  it("deletes nothing and keeps the link valid when a step fails", async () => {
    const { app } = await ready;
    const prisma = app.get(PrismaService);
    const player = await record(app, EMAIL);
    const token = await requestToken(player.agent);
    const before = await rowsOf(prisma, player.userId);

    vi.spyOn(app.get(GamesRepository), "deleteAllWithContents").mockRejectedValueOnce(new Error("Connection lost"));

    expect((await confirm(player.agent, token)).status).toBe(500);
    expect(await rowsOf(prisma, player.userId)).toEqual(before);
    expect(Buffer.from(await app.get(StorageService).get(BUCKET, player.storageKey))).toEqual(FILE);
    expect((await confirm(player.agent, token)).status).toBe(204);
  });

  it.each(["trade", "deletion"] as const)(
    "leaves no row of a trade saved at the same time, %s first",
    async (first) => {
      const { app } = await ready;
      const prisma = app.get(PrismaService);
      const f = await createLedgerFixture(app, EMAIL);
      const { id: userId } = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
      const token = await requestToken(f.agent);
      const save = () => postTransaction(f);
      const erase = () => confirm(f.agent, token);
      const responses = await queueBehindUsers(prisma, first === "trade" ? [save, erase] : [erase, save]);
      const [trade, deletion] = first === "trade" ? responses : [...responses].reverse();

      expect(deletion?.status).toBe(204);
      expect(trade?.status).toBe(first === "trade" ? 201 : 409);

      const after = await rowsOf(prisma, userId);

      expect(emptyTables(after)).toEqual(Object.keys(after));
    },
  );

  it("erases the account and logs the file when the storage fails after the commit", async () => {
    const { app } = await ready;
    const player = await record(app, EMAIL);
    const token = await requestToken(player.agent);
    const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);

    vi.spyOn(app.get(StorageService), "delete").mockRejectedValue(new Error("Storage unavailable"));

    expect((await confirm(player.agent, token)).status).toBe(204);
    expect(await app.get(PrismaService).user.count()).toBe(0);
    expect(log).toHaveBeenCalledWith(expect.stringContaining(player.storageKey));
  });
});
