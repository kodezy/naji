import { MCP_SCOPES, type McpLevel, mcpLevel } from "@naji/schemas";

const OFFLINE_SCOPE = "offline_access";

const LEVEL_ORDER: McpLevel[] = ["read", "write", "delete"];

const LEVEL_SCOPES: Record<McpLevel, string[]> = {
  read: ["mcp:read"],
  write: ["mcp:read", "mcp:write"],
  delete: ["mcp:read", "mcp:write", "mcp:delete"],
};

export type OAuthRequest = {
  clientId: string;
  redirectHost: string;
  levels: McpLevel[];
  defaultLevel: McpLevel;
  offlineAccess: boolean;
};

type OAuthRequestResult = { status: "ok"; request: OAuthRequest } | { status: "invalid" };

export function readOAuthRequest(search: string, now: Date = new Date()): OAuthRequestResult {
  const params = new URLSearchParams(search);
  const clientId = params.get("client_id");
  const redirectUri = params.get("redirect_uri");
  const expires = Number(params.get("exp"));

  if (!clientId || !redirectUri || !params.get("sig") || !Number.isFinite(expires) || expires * 1000 <= now.getTime()) {
    return { status: "invalid" };
  }

  const scopes = (params.get("scope") ?? "").split(" ").filter(Boolean);
  const requested = mcpLevel(scopes.filter((scope) => (MCP_SCOPES as readonly string[]).includes(scope)));
  const host = redirectHost(redirectUri);

  if (requested === null || host === null) {
    return { status: "invalid" };
  }

  const levels = LEVEL_ORDER.slice(0, LEVEL_ORDER.indexOf(requested) + 1);

  return {
    status: "ok",
    request: {
      clientId,
      redirectHost: host,
      levels,
      defaultLevel: levels.includes("write") ? "write" : "read",
      offlineAccess: scopes.includes(OFFLINE_SCOPE),
    },
  };
}

export function grantedScopes(level: McpLevel, offlineAccess: boolean): string {
  return [...LEVEL_SCOPES[level], ...(offlineAccess ? [OFFLINE_SCOPE] : [])].join(" ");
}

export function authorizationRedirect(data: unknown): string | undefined {
  if (typeof data !== "object" || data === null) {
    return undefined;
  }

  const { redirect, url } = data as { redirect?: unknown; url?: unknown };

  return redirect === true && typeof url === "string" ? url : undefined;
}

function redirectHost(redirectUri: string): string | null {
  try {
    const url = new URL(redirectUri);

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.host;
    }

    return url.host ? `${url.protocol}//${url.host}` : url.protocol;
  } catch {
    return null;
  }
}
