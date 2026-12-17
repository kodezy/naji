import { afterAll, describe, expect, it } from "vitest";

import { testApp } from "../../../test/support/http.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";

describe("createApp", () => {
  const listenersBefore = process.listenerCount("SIGTERM");
  const ready = testApp();

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  it("injects the config into PrismaService through the config token", async () => {
    const { app } = await ready;
    const rows = await app.get(PrismaService).$queryRaw<{ ok: number }[]>`SELECT 1 AS ok`;

    expect(rows[0]?.ok).toBe(1);
  });

  it("listens for SIGTERM so a deploy closes the app instead of killing it", async () => {
    await ready;

    expect(process.listenerCount("SIGTERM")).toBeGreaterThan(listenersBefore);
  });

  it("serves unknown routes as JSON errors under the api prefix", async () => {
    const { http } = await ready;
    const response = await http.get("/api/nope");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ code: "NOT_FOUND" });
  });
});
