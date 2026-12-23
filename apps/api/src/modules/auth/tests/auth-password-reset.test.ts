import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { newAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { connectMcp } from "../../../../test/support/mcp-client.js";
import { linkPath } from "../../../../test/support/outbox.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const PASSWORD = "correct-horse-battery";
const NEW_PASSWORD = "another-secret-phrase";
const EMAIL = "player@mail.com";

describe("password reset", () => {
  const ready = testApp((config) => {
    config.mail.retryDelayMs = 50;
  });

  beforeEach(async () => {
    const { app, outbox } = await ready;

    await resetDatabase(app.get(PrismaService));
    await outbox.clear(app);
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function requestReset(email = EMAIL, headers: Record<string, string> = {}) {
    const { app } = await ready;

    return newAgent(app).post("/api/auth/request-password-reset").set(headers).send({ email });
  }

  async function resetLink() {
    const { app, outbox } = await ready;

    await requestReset();

    return linkPath((await outbox.delivered(app)).at(-1));
  }

  function tokenOf(link: string): string {
    return new URL(link, "http://localhost").pathname.split("/").at(-1) ?? "";
  }

  async function submitReset(token: string, newPassword = NEW_PASSWORD) {
    const { app } = await ready;

    return newAgent(app).post("/api/auth/reset-password").send({ token, newPassword });
  }

  async function signIn(password: string) {
    const { app } = await ready;

    return newAgent(app).post("/api/auth/sign-in/email").send({ email: EMAIL, password });
  }

  it("answers identically for a known and an unknown email and mails only the known one", async () => {
    const { app, outbox } = await ready;

    await signUp(app);
    await outbox.clear(app);

    const known = await requestReset(EMAIL);
    const unknown = await requestReset("nobody@mail.com");

    expect(known.status).toBe(200);
    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);

    const messages = await outbox.delivered(app);

    expect(messages.map(({ to }) => to)).toEqual([EMAIL]);
    expect(linkPath(messages[0])).toMatch(/^\/api\/auth\/reset-password\/[^/?]+\?callbackURL=%2Freset-password$/);
  });

  it("answers the same when the mail provider fails and delivers the link once it is back", async () => {
    const { app, outbox } = await ready;

    await signUp(app);

    const delivered = await requestReset();

    await outbox.clear(app);
    outbox.failing = true;

    const failed = await requestReset();

    expect(failed.status).toBe(delivered.status);
    expect(failed.body).toEqual(delivered.body);
    expect(await outbox.delivered(app)).toEqual([]);

    outbox.failing = false;

    await vi.waitFor(async () => {
      expect((await outbox.delivered(app)).map(({ to }) => to)).toEqual([EMAIL]);
    });
  });

  it("mails an unverified account too and keeps it unverified after the reset", async () => {
    const { app } = await ready;

    await newAgent(app).post("/api/auth/sign-up/email").send({ email: EMAIL, password: PASSWORD, name: "Test User" });

    const token = tokenOf(await resetLink());

    expect((await submitReset(token)).status).toBe(200);
    expect(await app.get(PrismaService).user.findUniqueOrThrow({ where: { email: EMAIL } })).toMatchObject({
      emailVerified: false,
    });
    expect((await signIn(NEW_PASSWORD)).body).toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
  });

  it("writes the reset email in the language of the header", async () => {
    const { app, outbox } = await ready;

    await signUp(app);
    await outbox.clear(app);
    await requestReset(EMAIL, { "x-naji-locale": "en-US" });

    const [message] = await outbox.delivered(app);

    expect(message?.subject).toBe("Reset your Naji password");
  });

  it("redirects the emailed link to the reset screen without spending the token", async () => {
    const { app } = await ready;

    await signUp(app);

    const link = await resetLink();
    const opened = await newAgent(app).get(link);
    const token = tokenOf(link);

    expect(opened.status).toBe(302);
    expect(opened.get("Location")).toBe(`http://localhost:5173/reset-password?token=${token}`);
    expect((await newAgent(app).get(link)).status).toBe(302);
    expect((await submitReset(token)).status).toBe(200);
  });

  it("redirects an unknown token to the reset screen with INVALID_TOKEN", async () => {
    const { app } = await ready;
    const opened = await newAgent(app).get("/api/auth/reset-password/unknown?callbackURL=%2Freset-password");

    expect(opened.status).toBe(302);
    expect(opened.get("Location")).toBe("http://localhost:5173/reset-password?error=INVALID_TOKEN");
  });

  it("replaces the password and revokes every session of the user", async () => {
    const { app } = await ready;
    const first = await signUp(app);
    const second = newAgent(app);

    await second.post("/api/auth/sign-in/email").send({ email: EMAIL, password: PASSWORD });

    const token = tokenOf(await resetLink());
    const reset = await submitReset(token);

    expect(reset.status).toBe(200);
    expect((await first.get("/api/me")).status).toBe(401);
    expect((await second.get("/api/me")).status).toBe(401);
    expect((await signIn(PASSWORD)).status).toBe(401);
    expect((await signIn(NEW_PASSWORD)).status).toBe(200);
  });

  it("disconnects every app of the user and leaves other users' apps", async () => {
    const { app } = await ready;
    const agent = await signUp(app);
    const other = await signUp(app, "other@mail.com");

    await connectMcp(app, agent);
    await connectMcp(app, other);

    expect((await submitReset(tokenOf(await resetLink()))).status).toBe(200);

    const { id } = await app.get(PrismaService).user.findUniqueOrThrow({ where: { email: EMAIL } });

    expect(await app.get(PrismaService).oauthConsent.count({ where: { userId: id } })).toBe(0);
    expect(await app.get(PrismaService).oauthRefreshToken.count({ where: { userId: id } })).toBe(0);
    expect((await other.get("/api/connections")).body).toHaveLength(1);
  });

  it("refuses a token that was already used", async () => {
    const { app } = await ready;

    await signUp(app);

    const token = tokenOf(await resetLink());

    expect((await submitReset(token)).status).toBe(200);

    const reused = await submitReset(token, "yet-another-phrase");

    expect(reused.status).toBe(400);
    expect(reused.body).toMatchObject({ code: "INVALID_TOKEN" });
    expect((await signIn(NEW_PASSWORD)).status).toBe(200);
  });

  it("refuses an expired token", async () => {
    const { app } = await ready;

    await signUp(app);

    const token = tokenOf(await resetLink());

    await app.get(PrismaService).verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

    const expired = await submitReset(token);

    expect(expired.status).toBe(400);
    expect(expired.body).toMatchObject({ code: "INVALID_TOKEN" });
    expect((await signIn(PASSWORD)).status).toBe(200);
  });

  it("refuses a too short password and keeps the token valid", async () => {
    const { app } = await ready;

    await signUp(app);

    const token = tokenOf(await resetLink());

    expect((await submitReset(token, "short")).status).toBe(400);
    expect((await submitReset(token)).status).toBe(200);
  });
});
