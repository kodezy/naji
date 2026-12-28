import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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

const PERIOD = { from: "2026-10-01", to: "2026-12-31" };

type Data = { items: { name: string }[]; quantity: number; [key: string]: unknown };

describe("MCP read tools", () => {
  const ready = testApp();
  let fixture: LedgerFixture;
  let client: Client;
  let other: Client;

  beforeAll(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
    fixture = await createLedgerFixture(app);
    await postTransaction(fixture, { quantity: 10, total: "100.00" });
    await postTransaction(fixture, { type: "SELL", quantity: 4, total: "80.00", occurredOn: "2026-11-02T00:00" });
    await postService(fixture);
    client = (await connectMcp(app, fixture.agent, { scope: "mcp:read" })).client;
    other = (await connectMcp(app, await signUp(app, "other@mail.com"), { scope: "mcp:read" })).client;
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function call(who: Client, name: string, args: Record<string, unknown> = {}) {
    const result = await who.callTool({ name, arguments: args });

    return { isError: result.isError === true, data: result.structuredContent as Data };
  }

  it("lists inventory equal to the HTTP response", async () => {
    const http = await fixture.agent.get("/api/inventory");
    const { data } = await call(client, "list_inventory");

    expect(data.items).toEqual(http.body);
    expect(data.items).toHaveLength(1);
  });

  it("returns a stock balance equal to the HTTP response", async () => {
    const query = { assetId: fixture.swordId, accountId: fixture.accountId, serverId: fixture.serverId };
    const http = await fixture.agent.get("/api/inventory/balance").query(query);
    const { data } = await call(client, "get_stock_balance", query);

    expect(data).toEqual(http.body);
    expect(data.quantity).toBe(6);
  });

  it("lists transactions equal to the HTTP response, with filters", async () => {
    const http = await fixture.agent.get("/api/transactions").query({ assetId: fixture.swordId, pageSize: 10 });
    const { data } = await call(client, "list_transactions", { assetId: fixture.swordId, pageSize: 10 });

    expect(data).toEqual(http.body);
    expect(data.items).toHaveLength(2);
  });

  it("gets a transaction and the suggestion", async () => {
    const page = await fixture.agent.get("/api/transactions");
    const first = page.body.items[0];
    const http = await fixture.agent.get(`/api/transactions/${first.id}`);

    expect((await call(client, "get_transaction", { id: first.id })).data).toEqual(http.body);
    expect((await call(client, "get_transaction_suggestion")).data).toEqual(
      (await fixture.agent.get("/api/transactions/suggestion")).body,
    );
  });

  it("returns every performance view equal to the HTTP responses", async () => {
    const summary = await fixture.agent.get("/api/performance/summary").query(PERIOD);
    const series = await fixture.agent.get("/api/performance/series").query({ ...PERIOD, granularity: "month" });
    const services = await fixture.agent.get("/api/performance/services-overview").query(PERIOD);

    expect((await call(client, "get_performance", { view: "summary", query: PERIOD })).data).toEqual(summary.body);
    expect(
      (await call(client, "get_performance", { view: "series", query: { ...PERIOD, granularity: "month" } })).data,
    ).toEqual(series.body);
    expect((await call(client, "get_performance", { view: "services_overview", query: PERIOD })).data).toEqual(
      services.body,
    );
  });

  it.each([
    ["customers", "top-customers"],
    ["communities", "top-communities"],
    ["assets", "top-assets"],
    ["games", "top-games"],
    ["categories", "top-categories"],
    ["services", "top-services"],
    ["service_categories", "top-service-categories"],
  ])("returns the %s ranking equal to the HTTP response", async (subject, path) => {
    const http = await fixture.agent.get(`/api/performance/${path}`).query(PERIOD);
    const { data, isError } = await call(client, "get_ranking", { subject, query: PERIOD });

    expect(isError).toBe(false);
    expect(data.items).toEqual(http.body);
  });

  it.each([
    ["game", "/api/games", gameQuery],
    ["account", "/api/accounts", gameQuery],
    ["server", "/api/servers", gameQuery],
    ["category", "/api/categories", gameQuery],
    ["service_category", "/api/service-categories", gameQuery],
    ["asset", "/api/assets", gameQuery],
    ["service", "/api/services", gameQuery],
  ])("lists and gets the %s kind equal to the HTTP responses", async (kind, path, query) => {
    const http = await fixture.agent.get(path).query(query(fixture));
    const { data } = await call(client, "list_catalog", { kind, ...query(fixture) });
    const first = http.body[0];
    const one = await call(client, "get_catalog_item", { kind, id: first.id });

    expect(data.items).toEqual(http.body);
    expect(one.data).toEqual(first);
  });

  it("searches assets by name and lists customers and communities", async () => {
    const found = await call(client, "list_catalog", { kind: "asset", gameId: fixture.gameId, q: "Swo" });

    expect(found.data.items.map((item: { name: string }) => item.name)).toEqual(["Sword"]);

    const customers = await fixture.agent.post("/api/customers").send({ name: "Ana" });
    const community = await fixture.agent
      .post("/api/communities")
      .send({ name: "Guild", customerIds: [customers.body.id] });

    expect((await call(client, "list_customers")).data.items).toEqual((await fixture.agent.get("/api/customers")).body);
    expect((await call(client, "get_customer", { id: customers.body.id })).data).toMatchObject({ name: "Ana" });
    expect((await call(client, "get_customers_overview", PERIOD)).data).toEqual(
      (await fixture.agent.get("/api/customers/overview").query(PERIOD)).body,
    );
    expect((await call(client, "list_communities")).data.items).toEqual(
      (await fixture.agent.get("/api/communities")).body,
    );
    expect(community.status).toBe(201);
  });

  it("shows another user none of the first user's data and answers coded errors for their ids", async () => {
    const page = await fixture.agent.get("/api/transactions");
    const id = page.body.items[0].id;

    expect((await call(other, "list_inventory")).data.items).toEqual([]);
    expect((await call(other, "list_transactions")).data.items).toEqual([]);
    expect((await call(other, "list_catalog", { kind: "game" })).data.items).toEqual([]);

    const foreign = await other.callTool({ name: "get_transaction", arguments: { id } });

    expect(foreign.isError).toBe(true);
    expect(JSON.parse((foreign.content as { text: string }[])[0]?.text ?? "{}")).toMatchObject({ code: "NOT_FOUND" });
  });

  it.each(["get_transaction", "get_customer", "get_catalog_item"])(
    "answers VALIDATION_ERROR for an id with a null character in %s",
    async (name) => {
      const result = await client.callTool({ name, arguments: { id: "a\0b", kind: "game" } });

      expect(result.isError).toBe(true);
      expect(JSON.parse((result.content as { text: string }[])[0]?.text ?? "{}")).toMatchObject({
        code: "VALIDATION_ERROR",
      });
    },
  );

  it("lists only read tools for a read token", async () => {
    const { tools } = await client.listTools();

    expect(tools.every((tool) => tool.annotations?.readOnlyHint === true)).toBe(true);
    expect(tools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining(["get_me", "list_catalog", "list_inventory", "get_performance", "get_ranking"]),
    );
  });
});

function gameQuery(f: LedgerFixture): Record<string, string> {
  return { gameId: f.gameId };
}
