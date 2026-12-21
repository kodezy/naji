import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { newAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { connectMcp } from "../../../../test/support/mcp-client.js";
import { decodeToken, resign } from "../../../../test/support/mcp-token.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const INITIALIZE = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } },
};

const MCP_HEADERS = { Accept: "application/json, text/event-stream" };

describe("MCP OAuth flow", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function post(token: string | null, body: unknown = INITIALIZE) {
    const { app } = await ready;
    const request = newAgent(app).post("/api/mcp").unset("Origin").set(MCP_HEADERS);

    if (token) {
      request.set("Authorization", `Bearer ${token}`);
    }

    return request.send(body as object);
  }

  async function legitToken(email?: string) {
    const { app } = await ready;
    const connection = await connectMcp(app, await signUp(app, email));
    const token = connection.provider.issuedTokens?.access_token ?? "";

    return { token, connection };
  }

  it("connects through discovery, registration, PKCE consent, and calls get_me", async () => {
    const { app } = await ready;
    const { client } = await connectMcp(app, await signUp(app));
    const result = await client.callTool({ name: "get_me", arguments: {} });

    expect(result.structuredContent).toMatchObject({ user: { email: "player@mail.com" }, level: "delete" });
  });

  it("issues a JWT access token with the at+jwt type, the resource audience, and the granted scopes", async () => {
    const { token } = await legitToken();
    const { header, claims } = decodeToken(token);

    expect(header.typ).toBe("at+jwt");
    expect(claims.aud).toBe("http://localhost:5173/api/mcp");
    expect(claims.iss).toBe("http://localhost:5173/api/auth");
    expect(String(claims.scope).split(" ")).toEqual(expect.arrayContaining(["mcp:read", "mcp:write", "mcp:delete"]));
  });

  it("answers 401 with the resource metadata challenge without a token", async () => {
    const response = await post(null);

    expect(response.status).toBe(401);
    expect(response.get("WWW-Authenticate")).toContain(
      'resource_metadata="http://localhost:5173/.well-known/oauth-protected-resource/api/mcp"',
    );
    expect(response.body).toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("answers 401 for a malformed token", async () => {
    const response = await post("not-a-token");

    expect(response.status).toBe(401);
    expect(response.get("WWW-Authenticate")).toContain("resource_metadata=");
  });

  it("answers 401 for tokens that are expired, for another audience, issuer, or type, or signed by another key", async () => {
    const { app } = await ready;
    const { token } = await legitToken();
    const now = Math.floor(Date.now() / 1000);

    expect((await post(token)).status).toBe(200);
    expect((await post(await resign(app, token, { claims: { exp: now - 60 } }))).status).toBe(401);
    expect((await post(await resign(app, token, { claims: { aud: "http://localhost:5173/api/other" } }))).status).toBe(
      401,
    );
    expect((await post(await resign(app, token, { claims: { iss: "http://evil.example" } }))).status).toBe(401);
    expect((await post(await resign(app, token, { header: { typ: "JWT" } }))).status).toBe(401);
    expect((await post(await resign(app, token, {}, true))).status).toBe(401);
  });

  it("answers 403 insufficient_scope for a token with no mcp scope", async () => {
    const { app } = await ready;
    const { token } = await legitToken();
    const response = await post(await resign(app, token, { claims: { scope: "offline_access" } }));

    expect(response.status).toBe(403);
    expect(response.get("WWW-Authenticate")).toContain('error="insufficient_scope"');
  });

  it("does not accept a session cookie on the MCP endpoint", async () => {
    const { app } = await ready;
    const agent = await signUp(app);
    const response = await agent.post("/api/mcp").set(MCP_HEADERS).send(INITIALIZE);

    expect(response.status).toBe(401);
  });

  it("does not accept an access token on session routes", async () => {
    const { app } = await ready;
    const { token } = await legitToken();
    const response = await newAgent(app).get("/api/games").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("accepts a token without an Origin header and answers JSON, not an event stream", async () => {
    const { token } = await legitToken();
    const response = await post(token);

    expect(response.status).toBe(200);
    expect(response.get("Content-Type")).toContain("application/json");
    expect(response.body).toMatchObject({ jsonrpc: "2.0", id: 1, result: { serverInfo: { name: "naji" } } });
  });

  it("answers 405 to GET and DELETE with a valid token", async () => {
    const { app } = await ready;
    const { token } = await legitToken();
    const agent = newAgent(app);

    expect((await agent.get("/api/mcp").set("Authorization", `Bearer ${token}`)).status).toBe(405);
    expect((await agent.delete("/api/mcp").set("Authorization", `Bearer ${token}`)).status).toBe(405);
  });

  it("keeps concurrent requests of different users apart", async () => {
    const { app } = await ready;
    const [first, second] = await Promise.all([
      connectMcp(app, await signUp(app, "first@mail.com")),
      connectMcp(app, await signUp(app, "second@mail.com")),
    ]);
    const [a, b] = await Promise.all([
      first.client.callTool({ name: "get_me", arguments: {} }),
      second.client.callTool({ name: "get_me", arguments: {} }),
    ]);

    expect(a.structuredContent).toMatchObject({ user: { email: "first@mail.com" } });
    expect(b.structuredContent).toMatchObject({ user: { email: "second@mail.com" } });
  });

  it("returns access_denied when the person denies consent", async () => {
    const { app } = await ready;
    const agent = await signUp(app);

    await expect(connectMcp(app, agent, { consent: { accept: false } })).rejects.toThrow(/access_denied/);
  });

  it("grants only what the authorization request asked for", async () => {
    const { app } = await ready;
    const { provider } = await connectMcp(app, await signUp(app), { requestScope: "mcp:read offline_access" });
    const scopes = String(decodeToken(provider.issuedTokens?.access_token ?? "").claims.scope).split(" ");

    expect(scopes).toContain("mcp:read");
    expect(scopes).not.toContain("mcp:write");
  });

  it("does not let consent widen the scopes the request asked for", async () => {
    const { app } = await ready;

    await expect(
      connectMcp(app, await signUp(app), {
        requestScope: "mcp:read offline_access",
        consent: { accept: true, scope: "mcp:read mcp:write offline_access" },
      }),
    ).rejects.toThrow(/Scope not originally requested/);
  });

  it("serves the discovery documents at the origin root", async () => {
    const { app } = await ready;
    const agent = newAgent(app);
    const resource = await agent.get("/.well-known/oauth-protected-resource/api/mcp");
    const server = await agent.get("/.well-known/oauth-authorization-server/api/auth");

    expect(resource.status).toBe(200);
    expect(resource.body).toMatchObject({
      resource: "http://localhost:5173/api/mcp",
      authorization_servers: ["http://localhost:5173/api/auth"],
    });
    expect(server.status).toBe(200);
    expect(server.body).toMatchObject({
      issuer: "http://localhost:5173/api/auth",
      code_challenge_methods_supported: ["S256"],
    });
  });
});

describe("MCP access token lifetime", () => {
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

  it("rejects an expired access token and issues a new one from the refresh token", async () => {
    const { app } = await ready;
    const { provider, origin } = await connectMcp(app, await signUp(app));
    const expired = provider.issuedTokens?.access_token ?? "";

    await new Promise((resolve) => setTimeout(resolve, 2100));

    const rejected = await newAgent(app)
      .post("/api/mcp")
      .unset("Origin")
      .set({ ...MCP_HEADERS, Authorization: `Bearer ${expired}` })
      .send(INITIALIZE);

    expect(rejected.status).toBe(401);

    const refreshed = await fetch(`${origin}/api/auth/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: provider.issuedTokens?.refresh_token ?? "",
        client_id: provider.information?.client_id ?? "",
      }),
    });
    const body = (await refreshed.json()) as { access_token: string; refresh_token: string };

    expect(refreshed.status).toBe(200);
    expect(body.refresh_token).not.toBe(provider.issuedTokens?.refresh_token);

    const accepted = await newAgent(app)
      .post("/api/mcp")
      .unset("Origin")
      .set({ ...MCP_HEADERS, Authorization: `Bearer ${body.access_token}` })
      .send(INITIALIZE);

    expect(accepted.status).toBe(200);
  });
});
