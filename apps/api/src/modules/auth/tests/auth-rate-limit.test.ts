import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { loadTestConfig, type TestAgent } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { createApp } from "../../../app/create-app.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const PASSWORD = "correct-horse-battery";

let nextOctet = 1;

function freshIp(): string {
  const octet = nextOctet++;

  return `198.51.100.${octet}`;
}

describe("Better Auth rate limit", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const config = loadTestConfig();

    config.rateLimit.nestEnabled = false;
    config.rateLimit.authEnabled = true;
    config.rateLimit.authSensitiveMax = 2;
    app = await createApp(config);
    await app.init();
  });

  beforeEach(async () => {
    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    await app.close();
  });

  function signIn(agent: TestAgent, ip: string, email: string) {
    return agent.post("/api/auth/sign-in/email").set("X-Forwarded-For", ip).send({ email, password: PASSWORD });
  }

  it("returns 429 on the third sign-in from the same IP", async () => {
    const ip = freshIp();
    const agent = await signUp(app, "limited@mail.com");
    const first = await signIn(agent, ip, "limited@mail.com");
    const second = await signIn(agent, ip, "limited@mail.com");
    const third = await signIn(agent, ip, "limited@mail.com");

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(third.status).toBe(429);
    expect(third.body).toMatchObject({ message: "Too many requests. Please try again later." });
  });

  it("still answers get-session after the sign-in quota is exhausted", async () => {
    const ip = freshIp();
    const agent = await signUp(app, "session@mail.com");

    await signIn(agent, ip, "session@mail.com");
    await signIn(agent, ip, "session@mail.com");
    expect((await signIn(agent, ip, "session@mail.com")).status).toBe(429);

    const session = await agent.get("/api/auth/get-session").set("X-Forwarded-For", ip);

    expect(session.status).not.toBe(429);
  });
});
