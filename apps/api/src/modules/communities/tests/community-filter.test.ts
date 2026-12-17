import { inventoryAssetSchema, totalsSchema, transactionLocationSchema, transactionPageSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import { createLedgerFixture, type LedgerFixture, postTransaction } from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const NOVEMBER = "from=2026-11-01&to=2026-11-30";

describe("community filter", () => {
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
    const guild = (await f.agent.post("/api/communities").send({ name: "Guild", network: "DISCORD" })).body
      .id as string;
    const forum = (await f.agent.post("/api/communities").send({ name: "Forum", network: "WEBSITE" })).body
      .id as string;
    const ana = (await f.agent.post("/api/customers").send({ name: "Ana", communityIds: [guild] })).body.id as string;
    const bruno = (await f.agent.post("/api/customers").send({ name: "Bruno", communityIds: [forum] })).body
      .id as string;

    await postTransaction(f, { quantity: 10, total: "1000.00", occurredOn: "2026-11-01T00:00" });
    const toAna = await postTransaction(f, {
      type: "SELL",
      quantity: 2,
      total: "300.00",
      occurredOn: "2026-11-05T00:00",
      customerId: ana,
    });
    const toBruno = await postTransaction(f, {
      type: "SELL",
      quantity: 1,
      total: "110.00",
      occurredOn: "2026-11-06T00:00",
      customerId: bruno,
    });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "500.00", occurredOn: "2026-11-07T00:00" });

    return { f, guild, forum, ana, bruno, toAna: toAna.body.id as string, toBruno: toBruno.body.id as string };
  }

  async function list(f: LedgerFixture, query: string) {
    const response = await f.agent.get(`/api/transactions?${query}`);

    expect(response.status).toBe(200);

    return transactionPageSchema.parse(response.body);
  }

  it("lists only the trades of the community's customers", async () => {
    const { f, guild, forum, toAna, toBruno } = await seeded();

    expect((await list(f, `communityId=${guild}`)).items.map(({ id }) => id)).toEqual([toAna]);
    expect((await list(f, `communityId=${forum}`)).items.map(({ id }) => id)).toEqual([toBruno]);
    expect((await list(f, `communityId=${guild},${forum}`)).total).toBe(2);
    expect((await list(f, "")).total).toBe(4);
  });

  it("combines with the customer filter and matches nothing for an unknown id", async () => {
    const { f, guild, bruno } = await seeded();

    expect((await list(f, `communityId=${guild}&customerId=${bruno}`)).total).toBe(0);
    expect((await list(f, "communityId=unknown")).total).toBe(0);
  });

  it("counts a customer's trades once when they belong to every selected community", async () => {
    const { f, guild, forum, ana } = await seeded();

    await f.agent.patch(`/api/customers/${ana}`).send({ communityIds: [guild, forum] });

    expect((await list(f, `communityId=${guild},${forum}`)).total).toBe(2);
  });

  it("applies to the linked row location", async () => {
    const { f, guild, toAna, toBruno } = await seeded();
    const found = await f.agent.get(`/api/transactions/${toAna}/location?communityId=${guild}`);

    expect(transactionLocationSchema.parse(found.body)).toEqual({ page: 1 });
    expect((await f.agent.get(`/api/transactions/${toBruno}/location?communityId=${guild}`)).status).toBe(404);
  });

  it("restricts the Performance summary and series", async () => {
    const { f, guild } = await seeded();
    const summary = totalsSchema.parse(
      (await f.agent.get(`/api/performance/summary?${NOVEMBER}&communityId=${guild}`)).body,
    );
    const series = (await f.agent.get(`/api/performance/series?${NOVEMBER}&communityId=${guild}`)).body;
    const sales = z.array(z.object({ sales: z.string() })).parse(series.buckets);

    expect(summary).toMatchObject({ totalSales: "300.00", totalPurchases: "0.00", transactions: 1 });
    expect(sales.reduce((sum, { sales: value }) => sum + Number(value), 0)).toBe(300);
  });

  it("does not change Inventory", async () => {
    const { f, guild } = await seeded();
    const plain = await f.agent.get("/api/inventory");
    const scoped = await f.agent.get(`/api/inventory?communityId=${guild}`);

    expect(scoped.status).toBe(200);
    expect(z.array(inventoryAssetSchema).parse(scoped.body)).toEqual(z.array(inventoryAssetSchema).parse(plain.body));
  });
});
