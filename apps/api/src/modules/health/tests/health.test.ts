import { apiErrorSchema } from "@naji/schemas";
import type { INestApplication } from "@nestjs/common";
import type { Redis } from "ioredis";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { type TestAgent, testApp } from "../../../../test/support/http.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";
import { REDIS } from "../../../shared/redis/redis.js";

describe("health", () => {
  let app: INestApplication;
  let http: TestAgent;

  beforeAll(async () => {
    ({ app, http } = await testApp());
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("answers without a session while Postgres and Redis respond", async () => {
    const response = await http.get("/api/health");

    expect(response.status).toBe(200);
    expect(response.text).toBe("");
  });

  it.each([
    {
      failure: "Postgres rejects the query",
      breakDependency: () =>
        vi.spyOn(app.get(PrismaService), "$queryRaw").mockRejectedValue(new Error("db.internal refused")),
    },
    {
      failure: "Postgres never answers",
      breakDependency: () =>
        vi.spyOn(app.get(PrismaService), "$queryRaw").mockReturnValue(new Promise(() => {}) as never),
    },
    {
      failure: "Redis rejects the ping",
      breakDependency: () =>
        vi.spyOn(app.get<Redis>(REDIS), "ping").mockRejectedValue(new Error("redis.internal gone")),
    },
  ])("answers 503 without details when $failure", async ({ breakDependency }) => {
    breakDependency();

    const response = await http.get("/api/health");

    expect(response.status).toBe(503);
    expect(apiErrorSchema.parse(response.body)).toEqual({ code: "UNAVAILABLE", message: "Service unavailable" });
  });

  it("answers 500 without details when the rate limit cannot reach Redis", async () => {
    const limited = await testApp((config) => {
      config.rateLimit.nestEnabled = true;
    });

    try {
      const healthy = await limited.http.get("/api/health");

      limited.app.get<Redis>(REDIS).disconnect();

      const response = await limited.http.get("/api/health");

      expect(healthy.status).toBe(200);
      expect(response.status).toBe(500);
      expect(apiErrorSchema.parse(response.body)).toEqual({ code: "INTERNAL_ERROR", message: "Unexpected error" });
    } finally {
      await limited.app.close();
    }
  });

  it("keeps other routes behind a session", async () => {
    const response = await http.get("/api/games");

    expect(response.status).toBe(401);
  });
});
