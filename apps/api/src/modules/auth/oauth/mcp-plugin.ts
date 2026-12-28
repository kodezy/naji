import { mcp } from "@better-auth/mcp";
import { MCP_SCOPES } from "@naji/schemas";

import type { AppConfig } from "../../../shared/config/config.js";
import { WEB_PATHS } from "../web-paths.js";

export const MCP_PATH = "/api/mcp";

const REFRESH_SCOPE = "offline_access";
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function mcpPlugin(config: AppConfig) {
  const resource = `${config.authUrl}${MCP_PATH}`;

  return mcp({
    loginPage: WEB_PATHS.login,
    consentPage: WEB_PATHS.connect,
    resource,
    resources: [{ identifier: resource, allowedScopes: [...MCP_SCOPES, REFRESH_SCOPE] }],
    resourceSeedMode: "overwrite",
    scopes: [...MCP_SCOPES, REFRESH_SCOPE],
    accessTokenExpiresIn: config.oauth.accessTokenTtlSec,
    rateLimit: {
      register: { window: config.rateLimit.authSensitiveWindowSec, max: config.rateLimit.authSensitiveMax },
    },
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    clientRegistrationAllowedScopes: [...MCP_SCOPES],
    allowInsecureRedirectUri: (url) => LOOPBACK_HOSTS.has(url.hostname),
  });
}

export function withRefreshScope(query: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  const scopes = typeof query?.scope === "string" ? query.scope.split(" ").filter(Boolean) : [];

  if (!scopes.some((scope) => scope.startsWith("mcp:")) || scopes.includes(REFRESH_SCOPE)) {
    return query;
  }

  return { ...query, scope: [...scopes, REFRESH_SCOPE].join(" ") };
}
