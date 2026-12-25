import { randomUUID } from "node:crypto";

import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { testApp } from "../../../../test/support/http.js";
import {
  createLedgerFixture,
  type LedgerFixture,
  serviceBody,
  signUp,
  transactionBody,
} from "../../../../test/support/ledger-fixture.js";
import { connectMcp } from "../../../../test/support/mcp-client.js";
import { insertReferenceGame } from "../../../../test/support/reference.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const PERIOD = { from: "2026-10-01", to: "2026-12-31" };

type Data = ReturnType<typeof JSON.parse>;

describe("MCP write tools", () => {
  const ready = testApp();
  let fixture: LedgerFixture;
  let client: Client;

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
    fixture = await createLedgerFixture(app);
    client = (await connectMcp(app, fixture.agent, { scope: "mcp:read mcp:write" })).client;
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
    ["game", () => ({ name: "Ultima" }), { name: "Ultima Online" }],
    ["account", (f: LedgerFixture) => ({ gameId: f.gameId, name: "Bank" }), { name: "Bank 2" }],
    ["server", (f: LedgerFixture) => ({ gameId: f.gameId, name: "Pacific" }), { name: "Atlantic" }],
    ["category", (f: LedgerFixture) => ({ gameId: f.gameId, name: "Potion" }), { name: "Potions" }],
    ["service_type", (f: LedgerFixture) => ({ gameId: f.gameId, name: "Boost" }), { name: "Boosting" }],
    [
      "asset",
      (f: LedgerFixture) => ({ gameId: f.gameId, categoryId: f.categoryId, name: "Shield" }),
      { name: "Big shield" },
    ],
    [
      "service",
      (f: LedgerFixture) => ({ gameId: f.gameId, serviceTypeId: f.levelId, name: "Warm up" }),
      { name: "Warm up 2" },
    ],
  ] as const;

  it.each(KINDS)("creates and updates the %s kind", async (kind, build, change) => {
    const created = await call(client, "create_catalog_item", { kind, data: build(fixture) });

    expect(created.isError).toBe(false);
    expect(created.data.id).toBeTruthy();

    const updated = await call(client, "update_catalog_item", { kind, id: created.data.id, data: change });

    expect(updated.isError).toBe(false);
    expect(updated.data).toMatchObject({ id: created.data.id, ...change });
  });

  it("creates the default categories with a new game", async () => {
    const game = await call(client, "create_catalog_item", { kind: "game", data: { name: "Ultima" } });
    const categories = await fixture.agent.get(`/api/categories?gameId=${game.data.id}`);

    expect(categories.body.map((category: { name: string }) => category.name).sort()).toEqual([
      "Character",
      "Currency",
      "Item",
    ]);
  });

  it("answers DUPLICATE_NAME for a duplicate asset name", async () => {
    const result = await call(client, "create_catalog_item", {
      kind: "asset",
      data: { gameId: fixture.gameId, categoryId: fixture.categoryId, name: "sword" },
    });

    expect(result.isError).toBe(true);
    expect(result.data).toMatchObject({ code: "DUPLICATE_NAME" });
  });

  it("answers INVALID_REFERENCE with the field for an account of another game", async () => {
    const game = await call(client, "create_catalog_item", { kind: "game", data: { name: "Ultima" } });
    const account = await call(client, "create_catalog_item", {
      kind: "account",
      data: { gameId: game.data.id, name: "Bank" },
    });
    const result = await call(client, "create_transaction", {
      data: transactionBody(fixture, { accountId: account.data.id }),
    });

    expect(result.isError).toBe(true);
    expect(result.data).toMatchObject({ code: "INVALID_REFERENCE", details: { field: "accountId" } });
  });

  it("answers NOT_FOUND for another user's account", async () => {
    const { app } = await ready;
    const stranger = await createLedgerFixture(app, "stranger@mail.com");
    const result = await call(client, "create_transaction", {
      data: transactionBody(fixture, { accountId: stranger.accountId }),
    });

    expect(result.isError).toBe(true);
    expect(result.data).toMatchObject({ code: "NOT_FOUND" });
  });

  it("matches the web for a sale larger than the stock", async () => {
    const { app } = await ready;
    const twin = await createLedgerFixture(app, "twin@mail.com");
    const sequence = [
      { type: "BUY", quantity: 10, total: "100.00" },
      { type: "SELL", quantity: 15, total: "300.00", occurredOn: "2026-11-02T00:00" },
    ];
    const viaTool: Data[] = [];
    const viaWeb: Data[] = [];

    for (const step of sequence) {
      viaTool.push((await call(client, "create_transaction", { data: transactionBody(fixture, step) })).data);
      viaWeb.push(
        (
          await twin.agent
            .post("/api/transactions")
            .set("Idempotency-Key", randomUUID())
            .send(transactionBody(twin, step))
        ).body,
      );
    }

    const pick = ({ type, quantity, total, unitPrice, costOfSale, profit }: Data) => ({
      type,
      quantity,
      total,
      unitPrice,
      costOfSale,
      profit,
    });

    expect(viaTool.map(pick)).toEqual(viaWeb.map(pick));
    expect((await call(client, "get_stock_balance", { assetId: fixture.swordId })).data).toMatchObject({
      quantity: 0,
    });
  });

  it("writes once for a retried create with the same idempotencyKey and rejects the key with another body", async () => {
    const idempotencyKey = randomUUID();
    const body = transactionBody(fixture, { quantity: 3, total: "30.00" });
    const first = await call(client, "create_transaction", { idempotencyKey, data: body });
    const again = await call(client, "create_transaction", { idempotencyKey, data: body });
    const reused = await call(client, "create_transaction", { idempotencyKey, data: { ...body, quantity: 4 } });
    const page = await fixture.agent.get("/api/transactions");

    expect(again.data).toEqual(first.data);
    expect(page.body.items).toHaveLength(1);
    expect(reused.isError).toBe(true);
    expect(reused.data).toMatchObject({ code: "IDEMPOTENCY_KEY_REUSED" });
  });

  it("recalculates later profit on a retroactive update", async () => {
    const purchase = await call(client, "create_transaction", {
      data: transactionBody(fixture, { quantity: 10, total: "100.00" }),
    });

    await call(client, "create_transaction", {
      data: transactionBody(fixture, { type: "SELL", quantity: 5, total: "100.00", occurredOn: "2026-11-02T00:00" }),
    });

    const before = (await fixture.agent.get("/api/performance/summary").query(PERIOD)).body.realizedProfit;

    await call(client, "update_transaction", {
      id: purchase.data.id,
      data: transactionBody(fixture, { quantity: 10, total: "200.00" }),
    });

    const after = (await fixture.agent.get("/api/performance/summary").query(PERIOD)).body.realizedProfit;

    expect(before).toBe("50.00");
    expect(after).toBe("0.00");
  });

  it("counts a service in performance once it is completed through update_transaction", async () => {
    const created = await call(client, "create_transaction", { data: serviceBody(fixture) });
    const inProgress = await call(client, "get_performance", { view: "services_overview", query: PERIOD });

    expect(inProgress.data).toMatchObject({ inProgress: 1, completed: 0 });

    await call(client, "update_transaction", {
      id: created.data.id,
      data: serviceBody(fixture, { status: "COMPLETED", completedAt: "2026-12-01T09:00" }),
    });

    const done = await call(client, "get_performance", { view: "services_overview", query: PERIOD });
    const summary = await call(client, "get_performance", { view: "summary", query: PERIOD });

    expect(done.data).toMatchObject({ inProgress: 0, completed: 1 });
    expect(summary.data.totalSales).toBe("120.00");
  });

  it("round-trips customer and community memberships", async () => {
    const customer = await call(client, "create_customer", { name: "Ana" });
    const community = await call(client, "create_community", { name: "Guild", customerIds: [customer.data.id] });
    const listed = await call(client, "list_customers", {});

    expect(listed.data.items[0].communities).toEqual([expect.objectContaining({ id: community.data.id })]);

    await call(client, "update_customer", { id: customer.data.id, data: { communityIds: [] } });

    expect((await call(client, "list_communities", {})).data.items[0].members).toEqual([]);

    await call(client, "update_community", { id: community.data.id, data: { customerIds: [customer.data.id] } });

    expect((await call(client, "list_customers", {})).data.items[0].communities).toHaveLength(1);
  });

  it("answers a 404-coded error for another user's transaction and changes nothing", async () => {
    const { app } = await ready;
    const stranger = await createLedgerFixture(app, "stranger@mail.com");
    const mine = await call(client, "create_transaction", { data: transactionBody(fixture) });
    const result = await call(client, "update_transaction", { id: mine.data.id, data: transactionBody(fixture) });
    const strangerClient = (await connectMcp(app, stranger.agent, { scope: "mcp:read mcp:write" })).client;
    const foreign = await call(strangerClient, "update_transaction", {
      id: mine.data.id,
      data: transactionBody(stranger, { total: "999.00" }),
    });

    expect(result.isError).toBe(false);
    expect(foreign.isError).toBe(true);
    expect(foreign.data).toMatchObject({ code: "NOT_FOUND" });
    expect((await fixture.agent.get(`/api/transactions/${mine.data.id}`)).body.total).toBe("100.00");
  });

  it("creates a game from the reference, records a first use, and links or unlinks, but not for a reader", async () => {
    const { app } = await ready;
    const tibia = await insertReferenceGame(app.get(PrismaService), { items: ["Magic Sword"], servers: ["Antica"] });
    const reference = { gameId: tibia.id, serverIds: [], locale: "en-US" };
    const entry = (referenceId: string) => ({ referenceId, locale: "en-US" });
    const found = await call(client, "search_reference", { kind: "items", gameId: tibia.id, q: "sword" });
    const game = await call(client, "create_catalog_item", { kind: "game", data: { name: "New Tibia", reference } });
    const { assetId: _, accountId: __, serverId: ___, ...trade } = transactionBody(fixture);
    const recorded = await call(client, "create_transaction", {
      data: {
        ...trade,
        gameId: game.data.id,
        newAsset: entry(found.data.items[0].id),
        newServer: entry(tibia.serverId("Antica")),
      },
    });
    const linked = await call(client, "set_game_reference", { id: fixture.gameId, referenceGameId: tibia.id });
    const reader = (await connectMcp(app, await signUp(app, "reader@mail.com"), { scope: "mcp:read" })).client;
    const refused = await call(reader, "set_game_reference", { id: fixture.gameId, referenceGameId: null });
    const unlinked = await call(client, "set_game_reference", { id: fixture.gameId, referenceGameId: null });

    expect(recorded.data).toMatchObject({ asset: { name: "Magic Sword" }, server: { name: "Antica" } });
    expect(linked.data).toMatchObject({ game: { referenceId: tibia.id }, attached: expect.any(Number) });
    expect(linked.data.attached).toBeGreaterThan(0);
    expect(refused.data).toMatchObject({ code: "FORBIDDEN_SCOPE" });
    expect(unlinked.data).toEqual({ game: { ...linked.data.game, referenceId: null }, attached: 0 });
  });

  it("marks create tools non-destructive and update tools destructive, and hides them from a read token", async () => {
    const { app } = await ready;
    const { tools } = await client.listTools();
    const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));
    const reader = (await connectMcp(app, await signUp(app, "reader@mail.com"), { scope: "mcp:read" })).client;
    const readerNames = (await reader.listTools()).tools.map((tool) => tool.name);
    const forced = await call(reader, "create_customer", { name: "Nope" });

    for (const name of ["create_catalog_item", "create_customer", "create_community", "create_transaction"]) {
      expect(byName[name]?.annotations?.destructiveHint).toBe(false);
      expect(readerNames).not.toContain(name);
    }

    for (const name of ["update_catalog_item", "update_customer", "update_community", "update_transaction"]) {
      expect(byName[name]?.annotations?.destructiveHint).toBe(true);
      expect(readerNames).not.toContain(name);
    }

    expect(forced.data).toMatchObject({ code: "FORBIDDEN_SCOPE" });
  });
});
