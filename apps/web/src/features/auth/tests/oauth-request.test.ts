import { describe, expect, it } from "vitest";

import { authorizationRedirect, grantedScopes, readOAuthRequest } from "@/features/auth/utils/oauth-request";

const NOW = new Date("2026-12-21T12:00:00Z");
const EXP = String(Math.floor(NOW.getTime() / 1000) + 600);

function query(scope: string, overrides: Record<string, string> = {}) {
  return new URLSearchParams({
    client_id: "c1",
    redirect_uri: "https://claude.ai/api/mcp/auth_callback",
    scope,
    exp: EXP,
    sig: "abc",
    ...overrides,
  }).toString();
}

describe("readOAuthRequest", () => {
  it("offers only read for an app that asked for mcp:read", () => {
    const result = readOAuthRequest(query("mcp:read"), NOW);

    expect(result).toMatchObject({ status: "ok", request: { levels: ["read"], defaultLevel: "read" } });
  });

  it("offers the requested level and below, defaulting to read and write, never full access", () => {
    const result = readOAuthRequest(query("mcp:read mcp:write mcp:delete offline_access"), NOW);

    expect(result).toMatchObject({
      status: "ok",
      request: {
        clientId: "c1",
        redirectHost: "claude.ai",
        levels: ["read", "write", "delete"],
        defaultLevel: "write",
        offlineAccess: true,
      },
    });
  });

  it("shows the scheme of an app link, so it cannot pass for a website", () => {
    const hostOf = (redirect_uri: string) => readOAuthRequest(query("mcp:read", { redirect_uri }), NOW);

    expect(hostOf("other-app://claude.ai/callback")).toMatchObject({
      request: { redirectHost: "other-app://claude.ai" },
    });
    expect(hostOf("com.example.app:/callback")).toMatchObject({ request: { redirectHost: "com.example.app:" } });
  });

  it("is invalid when expired, unsigned, without a client or redirect, or without an mcp scope", () => {
    expect(readOAuthRequest(query("mcp:read", { exp: String(Math.floor(NOW.getTime() / 1000) - 1) }), NOW).status).toBe(
      "invalid",
    );
    expect(readOAuthRequest(query("mcp:read", { sig: "" }), NOW).status).toBe("invalid");
    expect(readOAuthRequest(query("mcp:read", { client_id: "" }), NOW).status).toBe("invalid");
    expect(readOAuthRequest(query("mcp:read", { redirect_uri: "not a url" }), NOW).status).toBe("invalid");
    expect(readOAuthRequest(query("openid"), NOW).status).toBe("invalid");
    expect(readOAuthRequest("", NOW).status).toBe("invalid");
  });
});

describe("grantedScopes", () => {
  it("expands a level to its scopes and adds offline access only when requested", () => {
    expect(grantedScopes("read", false)).toBe("mcp:read");
    expect(grantedScopes("write", true)).toBe("mcp:read mcp:write offline_access");
    expect(grantedScopes("delete", false)).toBe("mcp:read mcp:write mcp:delete");
  });
});

describe("authorizationRedirect", () => {
  it("returns the url only for a redirect response", () => {
    expect(authorizationRedirect({ redirect: true, url: "/connect?x=1" })).toBe("/connect?x=1");
    expect(authorizationRedirect({ redirect: false, url: "/x" })).toBeUndefined();
    expect(authorizationRedirect({ token: "t" })).toBeUndefined();
    expect(authorizationRedirect(null)).toBeUndefined();
  });
});
