import { customerSummarySchema, customersOverviewSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import { createLedgerFixture, postTransaction, signUp } from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("customer summaries", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function seeded() {
    const { app } = await ready;
    const f = await createLedgerFixture(app);
    const customer = (await f.agent.post("/api/customers").send({ name: "Ana" })).body.id as string;

    await f.agent.post("/api/customers").send({ name: "Bruno" });
    await postTransaction(f, { quantity: 4, total: "400.00", occurredOn: "2026-10-01T00:00", customerId: customer });
    await postTransaction(f, {
      type: "SELL",
      quantity: 1,
      total: "150.00",
      occurredOn: "2026-11-10T00:00",
      customerId: customer,
    });
    await postTransaction(f, {
      type: "SELL",
      quantity: 1,
      total: "80.00",
      occurredOn: "2026-11-20T00:00",
      customerId: customer,
    });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "120.00", occurredOn: "2026-11-25T00:00" });

    return { f, customer };
  }

  it("totals purchases, sales, count, profit, and last date per customer", async () => {
    const { f, customer } = await seeded();
    const response = await f.agent.get("/api/customers");
    const summaries = z.array(customerSummarySchema).parse(response.body);
    const ana = summaries.find(({ id }) => id === customer);
    const bruno = summaries.find(({ name }) => name === "Bruno");

    expect(ana).toMatchObject({
      totalBought: "400.00",
      totalSold: "230.00",
      transactions: 3,
      realizedProfit: "30.00",
      lastTransactionOn: "2026-11-20T00:00",
    });
    expect(bruno).toMatchObject({
      totalBought: "0.00",
      totalSold: "0.00",
      transactions: 0,
      realizedProfit: "0.00",
      lastTransactionOn: null,
    });
  });

  it("limits the list summary to a period", async () => {
    const { f, customer } = await seeded();
    const response = await f.agent.get("/api/customers?from=2026-11-01&to=2026-11-15");
    const ana = z
      .array(customerSummarySchema)
      .parse(response.body)
      .find(({ id }) => id === customer);

    expect(ana).toMatchObject({
      totalBought: "0.00",
      totalSold: "150.00",
      transactions: 1,
      realizedProfit: "50.00",
      lastTransactionOn: "2026-11-10T00:00",
    });
  });

  it("returns the all-time summary for one customer", async () => {
    const { f, customer } = await seeded();
    const response = await f.agent.get(`/api/customers/${customer}?from=2026-11-01`);

    expect(customerSummarySchema.parse(response.body)).toMatchObject({ transactions: 3, totalBought: "400.00" });
  });

  it("keeps summaries private to the owner", async () => {
    const { customer } = await seeded();
    const { app } = await ready;
    const intruder = await signUp(app, "intruder@mail.com");

    expect((await intruder.get(`/api/customers/${customer}`)).status).toBe(404);
    expect(z.array(customerSummarySchema).parse((await intruder.get("/api/customers")).body)).toEqual([]);
  });

  describe("overview", () => {
    async function overview(f: Awaited<ReturnType<typeof seeded>>["f"], query: string) {
      const response = await f.agent.get(`/api/customers/overview?${query}`);

      expect(response.status).toBe(200);

      return customersOverviewSchema.parse(response.body);
    }

    async function withCarla() {
      const { f, customer } = await seeded();
      const carla = (await f.agent.post("/api/customers").send({ name: "Carla" })).body.id as string;

      await postTransaction(f, {
        type: "SELL",
        quantity: 1,
        total: "90.00",
        occurredOn: "2026-11-12T00:00",
        customerId: carla,
      });

      return { f, customer };
    }

    it("counts who was active in the period", async () => {
      const { f } = await withCarla();

      expect(await overview(f, "from=2026-11-01&to=2026-11-30")).toEqual({ active: 2 });
      expect(await overview(f, "from=2026-10-01&to=2026-10-31")).toEqual({ active: 1 });
      expect(await overview(f, "from=2026-12-01&to=2026-12-31")).toEqual({ active: 0 });
      expect(await overview(f, "")).toEqual({ active: 2 });
    });

    it("follows the name search", async () => {
      const { f } = await withCarla();

      expect(await overview(f, "from=2026-11-01&to=2026-11-30&q=car")).toEqual({ active: 1 });
    });

    it("never counts another user's customers", async () => {
      await withCarla();
      const { app } = await ready;
      const intruder = await signUp(app, "intruder@mail.com");

      expect(
        customersOverviewSchema.parse((await intruder.get("/api/customers/overview?from=2026-11-01")).body),
      ).toEqual({ active: 0 });
    });
  });
});
