import { connectionSchema } from "@naji/schemas";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../../test/support/db.js";
import { newAgent, testApp } from "../../../../../test/support/http.js";
import { signUp } from "../../../../../test/support/ledger-fixture.js";
import { connectMcp, MCP_URL, type TestOAuthProvider } from "../../../../../test/support/mcp-client.js";
import { PrismaService } from "../../../../shared/prisma/prisma.service.js";

const INITIALIZE = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } },
};

function refresh(origin: string, provider: TestOAuthProvider) {
  return fetch(`${origin}/api/auth/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: provider.issuedTokens?.refresh_token ?? "",
      client_id: provider.information?.client_id ?? "",
      resource: MCP_URL,
    }),
  });
}

describe("connections", () => {
  const ready = testApp((config) => {
    config.oauth.accessTokenTtlSec = 1;
  });

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  it("lists the apps a user connected with name, level, and date, newest first", async () => {
    const { app } = await ready;
    const agent = await signUp(app);

    await connectMcp(app, agent, { scope: "mcp:read" });
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await connectMcp(app, agent, { scope: "mcp:read mcp:write" });

    const response = await agent.get("/api/connections");
    const connections = z.array(connectionSchema).parse(response.body);

    expect(response.status).toBe(200);
    expect(connections.map(({ level }) => level)).toEqual(["write", "read"]);
    expect(connections[0]).toMatchObject({ name: "Test app" });
    expect(new Date(connections[0]?.connectedAt ?? "").getTime()).toBeGreaterThanOrEqual(
      new Date(connections[1]?.connectedAt ?? "").getTime(),
    );
  });

  it("requires a session and lists nothing of another user", async () => {
    const { app } = await ready;
    const agent = await signUp(app);

    await connectMcp(app, agent);

    expect((await newAgent(app).get("/api/connections")).status).toBe(401);
    expect((await (await signUp(app, "other@mail.com")).get("/api/connections")).body).toEqual([]);
  });

  it("answers 404 when disconnecting another user's connection or an unknown client", async () => {
    const { app } = await ready;
    const agent = await signUp(app);
    const { provider } = await connectMcp(app, agent);
    const clientId = provider.information?.client_id ?? "";
    const other = await signUp(app, "other@mail.com");

    expect((await other.delete(`/api/connections/${clientId}`)).status).toBe(404);
    expect((await agent.delete("/api/connections/unknown")).status).toBe(404);
    expect((await agent.get("/api/connections")).body).toHaveLength(1);
  });

  it("deletes the grant and the refresh tokens so the app can no longer refresh, and the access token expires", async () => {
    const { app } = await ready;
    const agent = await signUp(app);
    const { provider, origin } = await connectMcp(app, agent);
    const clientId = provider.information?.client_id ?? "";
    const accessToken = provider.issuedTokens?.access_token ?? "";
    const prisma = app.get(PrismaService);
    const call = (token: string) =>
      newAgent(app)
        .post("/api/mcp")
        .unset("Origin")
        .set({ Authorization: `Bearer ${token}`, Accept: "application/json, text/event-stream" })
        .send(INITIALIZE);

    expect(await prisma.oauthRefreshToken.count({ where: { clientId } })).toBeGreaterThan(0);
    expect((await agent.delete(`/api/connections/${clientId}`)).status).toBe(204);
    expect(await prisma.oauthConsent.count({ where: { clientId } })).toBe(0);
    expect(await prisma.oauthRefreshToken.count({ where: { clientId } })).toBe(0);
    expect((await agent.get("/api/connections")).body).toEqual([]);

    expect((await refresh(origin, provider)).status).toBe(400);

    await new Promise((resolve) => setTimeout(resolve, 2100));

    expect((await call(accessToken)).status).toBe(401);
  });

  it("keeps an app connected after the person signs out", async () => {
    const { app } = await ready;
    const agent = await signUp(app);
    const { provider, origin } = await connectMcp(app, agent);

    expect((await agent.post("/api/auth/sign-out").send({})).status).toBe(200);
    expect((await refresh(origin, provider)).status).toBe(200);
  });

  it("keeps apps connected after a password change and disconnects them all on request", async () => {
    const { app } = await ready;
    const agent = await signUp(app);
    const other = await signUp(app, "other@mail.com");
    const first = await connectMcp(app, agent);
    const second = await connectMcp(app, agent);
    const foreign = await connectMcp(app, other);
    const changed = await agent
      .post("/api/auth/change-password")
      .send({ currentPassword: "correct-horse-battery", newPassword: "another-secret-phrase" });

    expect(changed.status).toBe(200);
    expect((await refresh(first.origin, first.provider)).status).toBe(200);

    expect((await agent.delete("/api/connections")).status).toBe(204);
    expect((await agent.get("/api/connections")).body).toEqual([]);
    expect((await refresh(second.origin, second.provider)).status).toBe(400);
    expect((await refresh(foreign.origin, foreign.provider)).status).toBe(200);
  });

  it("lets an app connect again and go through consent again after disconnecting", async () => {
    const { app } = await ready;
    const agent = await signUp(app);
    const first = await connectMcp(app, agent);

    await agent.delete(`/api/connections/${first.provider.information?.client_id}`);
    await connectMcp(app, agent);

    expect((await agent.get("/api/connections")).body).toHaveLength(1);
  });
});
