export const MCP_SCOPES = ["mcp:read", "mcp:write", "mcp:delete"] as const;

export type McpScope = (typeof MCP_SCOPES)[number];

export type McpLevel = "read" | "write" | "delete";

export function mcpLevel(scopes: readonly string[]): McpLevel | null {
  if (scopes.includes("mcp:delete")) {
    return "delete";
  }

  if (scopes.includes("mcp:write")) {
    return "write";
  }

  if (scopes.includes("mcp:read")) {
    return "read";
  }

  return null;
}
