import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../../test/support/db.js";
import { newAgent, testApp } from "../../../../../test/support/http.js";
import { signUp } from "../../../../../test/support/ledger-fixture.js";
import { linkPath } from "../../../../../test/support/outbox.js";
import { MailQueue } from "../../../../shared/mail/mail-queue.js";
import { PrismaService } from "../../../../shared/prisma/prisma.service.js";

const EMAIL = "player@mail.com";
const REQUEST_URL = "/api/me/deletion-request";

describe("account deletion request", () => {
  const ready = testApp((config) => {
    config.rateLimit.nestEnabled = true;
  });

  let nextOctet = 1;

  beforeEach(async () => {
    const { app, outbox } = await ready;

    await resetDatabase(app.get(PrismaService));
    await outbox.clear(app);
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function setup() {
    const { app, outbox } = await ready;
    const agent = await signUp(app, EMAIL);
    const ip = `198.51.100.${nextOctet++}`;

    await outbox.clear(app);

    return {
      app,
      outbox,
      agent,
      ip,
      prisma: app.get(PrismaService),
      ask: (locale = "en-US") =>
        agent.post(REQUEST_URL).set({ "x-naji-locale": locale, "X-Forwarded-For": ip }).send({}),
    };
  }

  it.each([
    ["en-US", "Confirm the deletion of your Naji account"],
    ["pt-BR", "Confirme a exclusão da sua conta do Naji"],
  ])("emails the signed-in user a link in %s", async (locale, subject) => {
    const { app, outbox, ask } = await setup();

    expect((await ask(locale)).status).toBe(204);

    const messages = await outbox.delivered(app);

    expect(messages.map(({ to, subject }) => ({ to, subject }))).toEqual([{ to: EMAIL, subject }]);
    expect(messages[0]?.text).toMatch(/http:\/\/localhost:5173\/delete-account\?token=[\w-]{43}\s/);
  });

  it("stores one link per user, without its token, valid for an hour", async () => {
    const { app, outbox, prisma, ask } = await setup();

    await Promise.all([ask(), ask()]);

    const rows = await prisma.verification.findMany();
    const messages = await outbox.delivered(app);
    const tokens = messages.map((message) => linkPath(message).split("token=")[1] ?? "");

    expect(rows).toHaveLength(1);
    expect(new Set(tokens).size).toBe(2);

    for (const token of tokens) {
      expect(JSON.stringify(rows)).not.toContain(token);
    }

    const lifetimeMs = (rows[0]?.expiresAt.getTime() ?? 0) - Date.now();

    expect(lifetimeMs).toBeGreaterThan(59 * 60 * 1000);
    expect(lifetimeMs).toBeLessThanOrEqual(60 * 60 * 1000);
  });

  it("requires a session", async () => {
    const { app } = await ready;

    expect((await newAgent(app).post(REQUEST_URL).send({})).status).toBe(401);
  });

  it("answers an error when the email cannot be queued", async () => {
    const { app, ask } = await setup();
    const enqueue = vi.spyOn(app.get(MailQueue), "enqueue").mockRejectedValueOnce(new Error("Redis unavailable"));

    try {
      expect((await ask()).status).toBe(500);
    } finally {
      enqueue.mockRestore();
    }
  });

  it("limits the requests of one IP without spending the limit of the other routes", async () => {
    const { agent, ip, ask } = await setup();
    const statuses: number[] = [];

    for (let attempt = 0; attempt < 6; attempt++) {
      statuses.push((await ask()).status);
    }

    expect(statuses).toEqual([204, 204, 204, 204, 204, 429]);
    expect((await agent.get("/api/me").set("X-Forwarded-For", ip)).status).toBe(200);
  });

  it("keeps the deletion of Better Auth disabled", async () => {
    const { agent, prisma } = await setup();

    expect((await agent.post("/api/auth/delete-user").send({})).status).toBe(404);
    expect(await prisma.user.count()).toBe(1);
  });
});
