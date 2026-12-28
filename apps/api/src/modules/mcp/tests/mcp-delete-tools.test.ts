import { randomUUID } from "node:crypto";

import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  postService,
  postTransaction,
  signUp,
} from "../../../../test/support/ledger-fixture.js";
import { connectMcp } from "../../../../test/support/mcp-client.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

type Data = ReturnType<typeof JSON.parse>;

describe("MCP delete tools", () => {
  const ready = testApp();
  let fixture: LedgerFixture;
  let client: Client;

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
    fixture = await createLedgerFixture(app);
    client = (await connectMcp(app, fixture.agent, { scope: "mcp:read mcp:write mcp:delete" })).client;
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function call(who: Client, name: string, args: Record<string, unknown>) {
    const result = await who.callTool({ name, arguments: args });
    const text = (result.content as { text: string }[])[0]?.text ?? "{}";

    return { isError: result.isError === true, data: (result.structuredContent ?? JSON.parse(text)) as Data };
  }

  const KINDS = [
    ["game", () => ({ name: "Ultima" })],
    ["account", (f: LedgerFixture) => ({ gameId: f.gameId, name: "Bank" })],
    ["server", (f: LedgerFixture) => ({ gameId: f.gameId, name: "Pacific" })],
    ["category", (f: LedgerFixture) => ({ gameId: f.gameId, name: "Potion" })],
    ["service_category", (f: LedgerFixture) => ({ gameId: f.gameId, name: "Boost" })],
    ["asset", (f: LedgerFixture) => ({ gameId: f.gameId, categoryId: f.categoryId, name: "Shield" })],
    ["service", (f: LedgerFixture) => ({ gameId: f.gameId, serviceCategoryId: f.levelId, name: "Warm up" })],
  ] as const;

  it.each(KINDS)("deletes an unused %s", async (kind, build) => {
    const created = await call(client, "create_catalog_item", { kind, data: build(fixture) });
    const removed = await call(client, "delete_catalog_item", { kind, id: created.data.id });

    expect(removed.data).toEqual({ removed: [created.data.id] });
    expect((await call(client, "get_catalog_item", { kind, id: created.data.id })).data).toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("answers IN_USE for records that are still referenced", async () => {
    await postTransaction(fixture);
    await postService(fixture);

    const attempts: [string, Record<string, unknown>][] = [
      ["delete_catalog_item", { kind: "asset", id: fixture.swordId }],
      ["delete_catalog_item", { kind: "account", id: fixture.accountId }],
      ["delete_catalog_item", { kind: "server", id: fixture.serverId }],
      ["delete_catalog_item", { kind: "service_category", id: fixture.levelId }],
      ["delete_catalog_item", { kind: "service", id: fixture.nightRunId }],
    ];

    for (const [name, args] of attempts) {
      const result = await call(client, name, args);

      expect(result.isError, `${name} ${JSON.stringify(args)}`).toBe(true);
      expect(result.data).toMatchObject({ code: "IN_USE" });
    }
  });

  it("deletes a customer and keeps their transactions without one", async () => {
    const customer = await call(client, "create_customer", { name: "Ana" });
    const purchase = (await postTransaction(fixture, { customerId: customer.data.id })).body;

    expect((await call(client, "delete_customers", { ids: [customer.data.id] })).data).toEqual({
      removed: [customer.data.id],
    });
    expect((await call(client, "get_transaction", { id: purchase.id })).data.customer).toBeNull();
  });

  it("deletes communities and customers, and leaves the customers of a community in place", async () => {
    const customer = await call(client, "create_customer", { name: "Ana" });
    const community = await call(client, "create_community", { name: "Guild", customerIds: [customer.data.id] });

    expect((await call(client, "delete_community", { id: community.data.id })).data).toEqual({
      removed: [community.data.id],
    });
    expect((await call(client, "list_customers", {})).data.items).toHaveLength(1);
    expect((await call(client, "delete_customers", { ids: [customer.data.id] })).data).toEqual({
      removed: [customer.data.id],
    });
    expect((await call(client, "list_customers", {})).data.items).toEqual([]);
  });

  it("removes nothing when one id of a bulk delete is foreign", async () => {
    const { app } = await ready;
    const stranger = await createLedgerFixture(app, "stranger@mail.com");
    const strangerClient = (await connectMcp(app, stranger.agent, { scope: "mcp:read mcp:write mcp:delete" })).client;
    const mine = await call(client, "create_customer", { name: "Ana" });
    const theirs = await call(strangerClient, "create_customer", { name: "Bia" });
    const result = await call(client, "delete_customers", { ids: [mine.data.id, theirs.data.id] });

    expect(result.isError).toBe(true);
    expect(result.data).toMatchObject({ code: "NOT_FOUND" });
    expect((await call(client, "list_customers", {})).data.items).toHaveLength(1);
    expect((await call(strangerClient, "list_customers", {})).data.items).toHaveLength(1);
  });

  it("rebuilds the stock when a purchase is deleted, as the web does", async () => {
    const { app } = await ready;
    const twin = await createLedgerFixture(app, "twin@mail.com");
    const purchase = (await postTransaction(fixture, { quantity: 10, total: "100.00" })).body;
    const twinPurchase = (await postTransaction(twin, { quantity: 10, total: "100.00" })).body;

    await postTransaction(fixture, { type: "SELL", quantity: 4, total: "80.00", occurredOn: "2026-11-02T00:00" });
    await postTransaction(twin, { type: "SELL", quantity: 4, total: "80.00", occurredOn: "2026-11-02T00:00" });

    const removed = await call(client, "delete_transactions", { ids: [purchase.id] });
    const web = await twin.agent.post("/api/transactions/bulk-delete").send({ ids: [twinPurchase.id] });
    const balance = (query: Record<string, string>) => fixture.agent.get("/api/inventory/balance").query(query);
    const twinBalance = await twin.agent
      .get("/api/inventory/balance")
      .query({ assetId: twin.swordId, accountId: twin.accountId, serverId: twin.serverId });
    const mine = await balance({ assetId: fixture.swordId, accountId: fixture.accountId, serverId: fixture.serverId });

    expect(removed.data).toEqual({ removed: [purchase.id] });
    expect(web.status).toBe(204);
    expect({ quantity: mine.body.quantity, cost: mine.body.cost }).toEqual({
      quantity: twinBalance.body.quantity,
      cost: twinBalance.body.cost,
    });
  });

  it("lists delete tools as destructive and hides them from a write token", async () => {
    const { app } = await ready;
    const writer = (await connectMcp(app, await signUp(app, "writer@mail.com"), { scope: "mcp:read mcp:write" }))
      .client;
    const names = ["delete_catalog_item", "delete_customers", "delete_community", "delete_transactions"];
    const listed = Object.fromEntries((await client.listTools()).tools.map((tool) => [tool.name, tool]));
    const writerNames = (await writer.listTools()).tools.map((tool) => tool.name);

    for (const name of names) {
      expect(listed[name]?.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
      expect(writerNames).not.toContain(name);
      expect((await call(writer, name, { id: randomUUID(), ids: [randomUUID()], kind: "game" })).data).toMatchObject({
        code: "FORBIDDEN_SCOPE",
      });
    }
  });
});
