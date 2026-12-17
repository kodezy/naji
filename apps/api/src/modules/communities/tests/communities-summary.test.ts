import { communitySummarySchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postService,
  postTransaction,
} from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

describe("community summaries", () => {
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
    const guild = (await f.agent.post("/api/communities").send({ name: "Guild" })).body.id as string;
    const forum = (await f.agent.post("/api/communities").send({ name: "Forum" })).body.id as string;
    const ana = (await f.agent.post("/api/customers").send({ name: "Ana", communityIds: [guild, forum] })).body.id;
    const bruno = (await f.agent.post("/api/customers").send({ name: "Bruno", communityIds: [guild] })).body.id;

    await f.agent.post("/api/customers").send({ name: "Carla" });
    await postTransaction(f, { quantity: 4, total: "400.00", occurredOn: "2026-10-01T00:00", customerId: ana });
    await postTransaction(f, {
      type: "SELL",
      quantity: 1,
      total: "150.00",
      occurredOn: "2026-11-10T00:00",
      customerId: ana,
    });
    await postTransaction(f, {
      type: "SELL",
      quantity: 1,
      total: "80.00",
      occurredOn: "2026-11-20T00:00",
      customerId: bruno,
    });
    await postTransaction(f, { type: "SELL", quantity: 1, total: "120.00", occurredOn: "2026-11-25T00:00" });

    return { f, guild, forum, ana, bruno };
  }

  async function summaries(f: LedgerFixture, query = "") {
    return z.array(communitySummarySchema).parse((await f.agent.get(`/api/communities${query}`)).body);
  }

  it("totals purchases, sales, count, profit, and last date over the members' trades", async () => {
    const { f } = await seeded();
    const [forum, guild] = await summaries(f);

    expect(guild).toMatchObject({
      name: "Guild",
      totalBought: "400.00",
      totalSold: "230.00",
      transactions: 3,
      realizedProfit: "30.00",
      lastTransactionOn: "2026-11-20T00:00",
    });
    expect(forum).toMatchObject({
      name: "Forum",
      totalBought: "400.00",
      totalSold: "150.00",
      transactions: 2,
      realizedProfit: "50.00",
      lastTransactionOn: "2026-11-10T00:00",
    });
  });

  it("counts a customer's trades once in each community they belong to", async () => {
    const { f } = await seeded();
    const [forum, guild] = await summaries(f);

    expect(forum?.totalSold).toBe("150.00");
    expect(guild?.totalSold).toBe("230.00");
    expect(Number(forum?.totalSold) + Number(guild?.totalSold)).toBeGreaterThan(230);
  });

  it("counts completed services as sales and ignores the unfinished ones", async () => {
    const { f, bruno } = await seeded();

    await postService(f, {
      customerId: bruno,
      status: "COMPLETED",
      startedAt: "2026-11-21T09:00",
      completedAt: "2026-11-21T10:00",
    });
    await postService(f, { customerId: bruno, startedAt: "2026-11-22T09:00" });
    await postService(f, { customerId: bruno, status: "CANCELED", startedAt: "2026-11-23T09:00" });

    const [, guild] = await summaries(f);

    expect(guild).toMatchObject({
      totalBought: "400.00",
      totalSold: "350.00",
      transactions: 4,
      realizedProfit: "150.00",
    });
  });

  it("limits money and counts to a period but not the members", async () => {
    const { f } = await seeded();
    const [, guild] = await summaries(f, "?from=2026-11-01&to=2026-11-30");

    expect(guild).toMatchObject({ totalBought: "0.00", totalSold: "230.00", transactions: 2 });
    expect(guild?.members.map(({ name }) => name)).toEqual(["Ana", "Bruno"]);
  });

  it("returns zeros and no last date for a community without trades", async () => {
    const { f } = await seeded();

    await f.agent.post("/api/communities").send({ name: "Empty" });

    const empty = (await summaries(f)).find(({ name }) => name === "Empty");

    expect(empty).toMatchObject({
      totalBought: "0.00",
      totalSold: "0.00",
      transactions: 0,
      realizedProfit: "0.00",
      lastTransactionOn: null,
      members: [],
    });
  });

  it("follows current membership, past trades included", async () => {
    const { f, guild, bruno } = await seeded();

    await f.agent.patch(`/api/customers/${bruno}`).send({ communityIds: [] });

    const after = (await summaries(f)).find(({ name }) => name === "Guild");

    expect(guild).toBeDefined();
    expect(after).toMatchObject({ totalSold: "150.00", transactions: 2 });
  });
});
