import { apiErrorSchema, PROFILE_PHOTO_MAX_CHARS, sessionUserSchema } from "@naji/schemas";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { loadTestConfig, newAgent, type TestAgent, testApp } from "../../../../test/support/http.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const PASSWORD = "correct-horse-battery";

describe("auth", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  it.each([
    ["google", "https://accounts.google.com/o/oauth2/v2/auth"],
    ["discord", "https://discord.com/api/oauth2/authorize"],
  ] as const)("starts the %s sign-in with the configured client", async (provider, authorizeUrl) => {
    const { app } = await ready;

    const response = await newAgent(app).post("/api/auth/sign-in/social").send({ provider, callbackURL: "/" });

    expect(response.status).toBe(200);

    const url = new URL(response.body.url);

    expect(url.origin + url.pathname).toBe(authorizeUrl);
    expect(url.searchParams.get("client_id")).toBe(loadTestConfig().social[provider].clientId);
    expect(url.searchParams.get("redirect_uri")).toBe(`http://localhost:5173/api/auth/callback/${provider}`);
  });

  async function signedUpAgent(
    email = "player@mail.com",
  ): Promise<{ app: INestApplication; agent: TestAgent; cookies: string[] }> {
    const { app } = await ready;
    const agent = newAgent(app);
    const response = await agent.post("/api/auth/sign-up/email").send({ email, password: PASSWORD, name: "Test User" });

    expect(response.status).toBe(200);

    await app.get(PrismaService).user.update({ where: { email: email.toLowerCase() }, data: { emailVerified: true } });

    const signIn = await agent.post("/api/auth/sign-in/email").send({ email, password: PASSWORD });

    expect(signIn.status).toBe(200);

    return { app, agent, cookies: signIn.get("Set-Cookie") ?? [] };
  }

  async function signedInAgent(app: INestApplication, email = "player@mail.com"): Promise<TestAgent> {
    const agent = newAgent(app);
    const response = await agent.post("/api/auth/sign-in/email").send({ email, password: PASSWORD });

    expect(response.status).toBe(200);

    return agent;
  }

  function userCount(app: INestApplication): Promise<number> {
    return app.get(PrismaService).user.count();
  }

  it("signs up and returns the user from me", async () => {
    const { agent } = await signedUpAgent();
    const response = await agent.get("/api/me");

    expect(response.status).toBe(200);
    expect(sessionUserSchema.parse(response.body)).toMatchObject({ email: "player@mail.com", name: "Test User" });
  });

  it("rejects me without a session", async () => {
    const { http } = await ready;
    const response = await http.get("/api/me");

    expect(response.status).toBe(401);
    expect(apiErrorSchema.parse(response.body).code).toBe("UNAUTHENTICATED");
  });

  it("invalidates the cookie on sign-out", async () => {
    const { app, agent, cookies } = await signedUpAgent();

    expect((await newAgent(app).get("/api/me").set("Cookie", cookies)).status).toBe(200);

    const signOut = await agent.post("/api/auth/sign-out").send({});

    expect(signOut.status).toBe(200);

    const reused = await newAgent(app).get("/api/me").set("Cookie", cookies);

    expect(reused.status).toBe(401);
    expect(apiErrorSchema.parse(reused.body).code).toBe("UNAUTHENTICATED");
  });

  it("stores emails in lowercase", async () => {
    const { app } = await signedUpAgent("User@Mail.com");

    await signedInAgent(app, "user@mail.com");

    expect(await userCount(app)).toBe(1);
  });

  it("rejects a sign-up without a name", async () => {
    const { app } = await ready;
    const response = await newAgent(app)
      .post("/api/auth/sign-up/email")
      .send({ email: "player@mail.com", password: PASSWORD, name: "   " });

    expect(response.status).toBe(400);
    expect(await userCount(app)).toBe(0);
  });

  it("updates the name and the photo", async () => {
    const { app, agent } = await signedUpAgent();
    const image = "data:image/jpeg;base64,abc";

    expect((await agent.post("/api/auth/update-user").send({ name: "Ana Souza", image })).status).toBe(200);
    expect(await app.get(PrismaService).user.findFirstOrThrow()).toMatchObject({ name: "Ana Souza", image });
    expect((await agent.post("/api/auth/update-user").send({ image: "" })).status).toBe(200);
  });

  it.each([
    ["an empty name", { name: "" }],
    ["a photo that is not a jpeg data url", { image: "https://example.com/photo.png" }],
    ["an oversized photo", { image: `data:image/jpeg;base64,${"a".repeat(PROFILE_PHOTO_MAX_CHARS)}` }],
  ])("rejects a profile update with %s", async (_, body) => {
    const { app, agent } = await signedUpAgent();
    const response = await agent.post("/api/auth/update-user").send(body);

    expect(response.status).toBe(400);
    expect(await app.get(PrismaService).user.findFirstOrThrow()).toMatchObject({ name: "Test User", image: null });
  });

  it("hashes the password with argon2id", async () => {
    const { app } = await signedUpAgent();
    const account = await app.get(PrismaService).authAccount.findFirstOrThrow({ where: { providerId: "credential" } });

    expect(account.password).toMatch(/^\$argon2id\$/);
  });

  it("revokes other sessions on password change", async () => {
    const { app, agent: current } = await signedUpAgent();
    const other = await signedInAgent(app);

    const change = await current
      .post("/api/auth/change-password")
      .send({ currentPassword: PASSWORD, newPassword: "another-secret-phrase" });

    expect(change.status).toBe(200);
    expect((await current.get("/api/me")).status).toBe(200);

    const revoked = await other.get("/api/me");

    expect(revoked.status).toBe(401);
    expect(apiErrorSchema.parse(revoked.body).code).toBe("UNAUTHENTICATED");
  });

  it("keeps every session when the current password is wrong", async () => {
    const { app, agent: current } = await signedUpAgent();
    const other = await signedInAgent(app);

    const change = await current
      .post("/api/auth/change-password")
      .send({ currentPassword: "wrong-password", newPassword: "another-secret-phrase" });

    expect(change.ok).toBe(false);
    expect((await current.get("/api/me")).status).toBe(200);
    expect((await other.get("/api/me")).status).toBe(200);
  });
});
