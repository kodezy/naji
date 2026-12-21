import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { McpLevel } from "@naji/schemas";
import { Logger } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { AppError } from "../../../shared/http/app-error.js";
import type { AccessTokenUser } from "../../auth/oauth/access-token.guard.js";
import { createMcpServer } from "../mcp.server.js";
import { getMe } from "../tools/me.js";
import { defineTool, type McpEffect } from "../tools/tool.js";

const calls: string[] = [];

function fake(effect: McpEffect, run: () => Promise<{ ok: boolean }> = async () => ({ ok: true })) {
  return defineTool({
    name: `${effect}_thing`,
    title: `${effect} thing`,
    effect,
    description: `A ${effect} tool`,
    input: z.object({ id: z.string().min(1) }),
    output: z.object({ ok: z.boolean() }),
    run: async () => {
      calls.push(effect);

      return run();
    },
  });
}

const TOOLS = [getMe, fake("read"), fake("create"), fake("update"), fake("delete")];

async function connect(level: McpLevel, tools = TOOLS) {
  const user: AccessTokenUser = { id: "user-1", email: "a@b.com", name: "A B", clientId: "client-1", level };
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer(user, tools);
  const client = new Client({ name: "t", version: "1" });

  await server.connect(serverSide);
  await client.connect(clientSide);

  return client;
}

function errorBody(result: unknown) {
  return JSON.parse((result as { content: { text: string }[] }).content[0]?.text ?? "{}");
}

describe("MCP tool registry", () => {
  afterEach(() => {
    calls.length = 0;
    vi.restoreAllMocks();
  });

  it("lists only the tools at or below the token level", async () => {
    const names = async (level: McpLevel) => (await (await connect(level)).listTools()).tools.map((tool) => tool.name);

    expect(await names("read")).toEqual(["get_me", "read_thing"]);
    expect(await names("write")).toEqual(["get_me", "read_thing", "create_thing", "update_thing"]);
    expect(await names("delete")).toHaveLength(5);
  });

  it("derives annotations from the effect and lists title and outputSchema", async () => {
    const { tools } = await (await connect("delete")).listTools();
    const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));

    expect(byName.read_thing?.annotations).toMatchObject({ readOnlyHint: true, openWorldHint: false });
    expect(byName.create_thing?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
    });
    expect(byName.update_thing?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: false,
    });
    expect(byName.delete_thing?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: false,
    });

    for (const tool of tools) {
      expect(tool.title).toBeTruthy();
      expect(tool.outputSchema).toMatchObject({ type: "object" });
      expect(tool.inputSchema).toMatchObject({ type: "object" });
    }
  });

  it("returns the instructions at initialize", async () => {
    const client = await connect("read");

    expect(client.getInstructions()).toMatch(/decimal string/);
    expect(client.getInstructions()).toMatch(/get_me/);
    expect(client.getInstructions()).toMatch(/local time, with no time zone/);
  });

  it("refuses a forced call above the level before the tool runs", async () => {
    const client = await connect("read");
    const result = await client.callTool({ name: "delete_thing", arguments: { id: "x" } });

    expect(result.isError).toBe(true);
    expect(errorBody(result)).toMatchObject({ code: "FORBIDDEN_SCOPE" });
    expect(calls).toEqual([]);
  });

  it("answers VALIDATION_ERROR with the issues for a schema-invalid input", async () => {
    const result = await (await connect("read")).callTool({ name: "read_thing", arguments: { id: "" } });

    expect(result.isError).toBe(true);
    expect(errorBody(result)).toMatchObject({ code: "VALIDATION_ERROR", details: [{ path: ["id"] }] });
    expect(calls).toEqual([]);
  });

  it("keeps the code and details of a service AppError", async () => {
    const tools = [
      fake("read", async () => {
        throw new AppError(422, "INVALID_REFERENCE", "Bad reference", { field: "accountId" });
      }),
    ];
    const result = await (await connect("read", tools)).callTool({ name: "read_thing", arguments: { id: "x" } });

    expect(result.isError).toBe(true);
    expect(errorBody(result)).toEqual({
      code: "INVALID_REFERENCE",
      message: "Bad reference",
      details: { field: "accountId" },
    });
  });

  it("answers INTERNAL_ERROR without a stack for an unknown error and logs it", async () => {
    const logged = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    const tools = [
      fake("read", async () => {
        throw new Error("secret detail at /srv/app.ts:1");
      }),
    ];
    const result = await (await connect("read", tools)).callTool({ name: "read_thing", arguments: { id: "x" } });

    expect(errorBody(result)).toEqual({ code: "INTERNAL_ERROR", message: "Unexpected error" });
    expect(JSON.stringify(result)).not.toMatch(/secret detail|app\.ts/);
    expect(String(logged.mock.calls[0]?.[0])).toContain("secret detail");
  });

  it("answers INTERNAL_ERROR when a tool returns something outside its output schema", async () => {
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);

    const tools = [fake("read", async () => ({ ok: "yes" }) as never)];
    const result = await (await connect("read", tools)).callTool({ name: "read_thing", arguments: { id: "x" } });

    expect(errorBody(result)).toEqual({ code: "INTERNAL_ERROR", message: "Unexpected error" });
  });

  it("returns structuredContent equal to the JSON text", async () => {
    const result = await (await connect("read")).callTool({ name: "read_thing", arguments: { id: "x" } });

    expect(result.structuredContent).toEqual({ ok: true });
    expect(JSON.parse((result.content as { text: string }[])[0]?.text ?? "")).toEqual(result.structuredContent);
  });

  it("logs user, client, tool, and outcome and never the arguments or results", async () => {
    const log = vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);

    await (await connect("read")).callTool({ name: "read_thing", arguments: { id: "sensitive-argument" } });

    const lines = log.mock.calls.map(([line]) => String(line));

    expect(lines).toContain(
      JSON.stringify({ userId: "user-1", clientId: "client-1", tool: "read_thing", outcome: "ok" }),
    );
    expect(lines.join()).not.toContain("sensitive-argument");
  });
});
