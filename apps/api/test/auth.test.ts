import { apiErrorSchema, sessionUserSchema } from "@naji/schemas";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { PrismaService } from "../src/shared/prisma/prisma.service.js";
import { resetDatabase } from "./support/db.js";
import { newAgent, type TestAgent, testApp } from "./support/http.js";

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

  async function signedUpAgent(
    email = "player@mail.com",
  ): Promise<{ app: INestApplication; agent: TestAgent; cookies: string[] }> {
    const { app } = await ready;
    const agent = newAgent(app);
    const response = await agent.post("/api/auth/sign-up/email").send({ email, password: PASSWORD });

    expect(response.status).toBe(200);

    return { app, agent, cookies: response.get("Set-Cookie") ?? [] };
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
    expect(sessionUserSchema.parse(response.body)).toMatchObject({ email: "player@mail.com", name: "player" });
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

  it("rejects a duplicate sign-up", async () => {
    const { app } = await signedUpAgent();
    const response = await newAgent(app)
      .post("/api/auth/sign-up/email")
      .send({ email: "player@mail.com", password: PASSWORD });

    expect(response.ok).toBe(false);
    expect(await userCount(app)).toBe(1);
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
