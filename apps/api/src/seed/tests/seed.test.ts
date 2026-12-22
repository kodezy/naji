import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../test/support/db.js";
import { testApp } from "../../../test/support/http.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { seedDemo } from "../demo.js";

const CREDENTIALS = { email: "demo@naji.dev", password: "naji-demo-123" };

describe("demo seed", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  it("creates the demo user with a game, customers, communities, services, and ledger-backed transactions", async () => {
    const { app } = await ready;
    const prisma = app.get(PrismaService);

    const result = await seedDemo(app, CREDENTIALS, { days: 10 });
    const user = await prisma.user.findUniqueOrThrow({ where: { email: CREDENTIALS.email } });

    expect(result.skipped).toBe(false);
    expect(result.transactions).toBeGreaterThan(0);
    expect(await prisma.transaction.count({ where: { userId: user.id } })).toBe(result.transactions);
    expect(await prisma.customer.count({ where: { userId: user.id } })).toBeGreaterThan(0);
    expect(await prisma.customerCommunity.count({ where: { userId: user.id } })).toBeGreaterThan(0);
    expect(await prisma.serviceDetail.groupBy({ by: ["status"], where: { userId: user.id } })).toHaveLength(3);
    expect(await prisma.stock.count({ where: { userId: user.id, quantity: { lt: 0 } } })).toBe(0);
  });

  it("creates the demo user already verified so it signs in", async () => {
    const { app, http } = await ready;

    await seedDemo(app, CREDENTIALS, { days: 3 });

    const response = await http.post("/api/auth/sign-in/email").send(CREDENTIALS);

    expect(response.status).toBe(200);
    expect(await app.get(PrismaService).user.findUniqueOrThrow({ where: { email: CREDENTIALS.email } })).toMatchObject({
      emailVerified: true,
    });
  });

  it("does nothing when the user already has data", async () => {
    const { app } = await ready;
    const prisma = app.get(PrismaService);

    await seedDemo(app, CREDENTIALS, { days: 5 });

    const before = await prisma.transaction.count();
    const again = await seedDemo(app, CREDENTIALS, { days: 5 });

    expect(again).toEqual({ skipped: true, transactions: 0 });
    expect(await prisma.transaction.count()).toBe(before);
  });
});
